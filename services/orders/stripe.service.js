import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import stripe from "@/lib/stripe";
import connectDB from "@/lib/db";
import Order, { ORDER_STATUS, PAYMENT_STATUS } from "@/models/Order";
import WebhookEvent from "@/models/WebhookEvent";
import { deductOrderInventory, restoreOrderInventory } from "./orders.service";
import { redeemCoupon, releaseCouponReservation } from "@/services/coupons/coupon.service";

const WEBHOOK_PROCESSING_LEASE_MS = 5 * 60 * 1000;
const FINAL_PAYMENT_STATUSES = [
  PAYMENT_STATUS.PAID,
  PAYMENT_STATUS.REFUNDED,
  PAYMENT_STATUS.PARTIALLY_REFUNDED,
];

function getPaymentIntentId(paymentIntent) {
  if (typeof paymentIntent === "string") return paymentIntent;
  return paymentIntent?.id || null;
}

async function claimWebhookEvent(event) {
  let record;

  try {
    record = await WebhookEvent.findOneAndUpdate(
      { eventId: event.id },
      {
        $setOnInsert: {
          eventId: event.id,
          eventType: event.type,
          status: "failed",
          metadata: { type: event.type },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    record = await WebhookEvent.findOne({ eventId: event.id });
    if (!record) throw error;
  }

  if (record.status === "processed") {
    return { alreadyProcessed: true };
  }

  const processingToken = randomUUID();
  const staleBefore = new Date(Date.now() - WEBHOOK_PROCESSING_LEASE_MS);
  const claimed = await WebhookEvent.findOneAndUpdate(
    {
      eventId: event.id,
      status: { $ne: "processed" },
      $or: [
        { status: { $ne: "processing" } },
        { processingStartedAt: { $lt: staleBefore } },
        { processingStartedAt: null },
      ],
    },
    {
      $set: {
        eventType: event.type,
        status: "processing",
        processingStartedAt: new Date(),
        processingToken,
        error: null,
      },
    },
    { new: true }
  );

  if (!claimed) {
    throw new Error(`Stripe webhook event ${event.id} is already being processed`);
  }

  return { processingToken };
}

function paymentIntentUpdate(session) {
  const paymentIntentId = getPaymentIntentId(session.payment_intent);
  return paymentIntentId ? { stripePaymentIntentId: paymentIntentId } : {};
}

async function setStripeSessionDetails(orderId, session) {
  const updates = {
    stripeSessionId: session.id,
    ...paymentIntentUpdate(session),
  };

  return Order.findOneAndUpdate(
    { _id: orderId },
    { $set: updates },
    { new: true }
  );
}

async function confirmOrderPayment({ orderId, sessionId, paymentIntentId, note }) {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const updates = {
        paymentStatus: PAYMENT_STATUS.PAID,
        orderStatus: ORDER_STATUS.CONFIRMED,
      };
      if (sessionId) updates.stripeSessionId = sessionId;
      if (paymentIntentId) updates.stripePaymentIntentId = paymentIntentId;

      let order = await Order.findOneAndUpdate(
        {
          _id: orderId,
          paymentStatus: { $nin: FINAL_PAYMENT_STATUSES },
          orderStatus: { $ne: ORDER_STATUS.CANCELLED },
        },
        {
          $set: updates,
          $push: {
            statusHistory: {
              status: ORDER_STATUS.CONFIRMED,
              note,
              updatedBy: "stripe_webhook",
              timestamp: new Date(),
            },
          },
        },
        { new: true, session }
      );

      if (!order) {
        order = await Order.findById(orderId).session(session);
      }
      if (!order) {
        throw new Error(`Order ${orderId} referenced in webhook not found`);
      }

      // Guard: Do not reactivate a cancelled order on late payment webhook; mark paid for refund review
      if (
        order.orderStatus === ORDER_STATUS.CANCELLED &&
        !FINAL_PAYMENT_STATUSES.includes(order.paymentStatus)
      ) {
        const lateUpdates = { paymentStatus: PAYMENT_STATUS.PAID };
        if (sessionId) lateUpdates.stripeSessionId = sessionId;
        if (paymentIntentId) lateUpdates.stripePaymentIntentId = paymentIntentId;

        await Order.updateOne(
          { _id: orderId },
          {
            $set: lateUpdates,
            $push: {
              statusHistory: {
                status: ORDER_STATUS.CANCELLED,
                note: "Late Stripe payment captured after order cancellation — manual refund review required",
                updatedBy: "stripe_webhook",
                timestamp: new Date(),
              },
            },
          },
          { session }
        );
        return;
      }

      if (order.paymentStatus === PAYMENT_STATUS.PAID) {
        const stripeDetails = {};
        if (sessionId) stripeDetails.stripeSessionId = sessionId;
        if (paymentIntentId) stripeDetails.stripePaymentIntentId = paymentIntentId;

        if (Object.keys(stripeDetails).length > 0) {
          await Order.updateOne(
            { _id: orderId, paymentStatus: PAYMENT_STATUS.PAID },
            { $set: stripeDetails },
            { session }
          );
        }
        await deductOrderInventory(orderId, session);
        // Redeem coupon (idempotent — no-op if already redeemed)
        await redeemCoupon(orderId, session);
      }
    });
  } finally {
    await session.endSession();
  }

  return Order.findById(orderId);
}

async function markOrderPaymentFailed({ orderId, paymentIntentId, message }) {
  const updates = { paymentStatus: PAYMENT_STATUS.FAILED };
  if (paymentIntentId) updates.stripePaymentIntentId = paymentIntentId;

  return Order.findOneAndUpdate(
    { _id: orderId, paymentStatus: PAYMENT_STATUS.PENDING },
    {
      $set: updates,
      $push: {
        statusHistory: {
          status: ORDER_STATUS.PENDING,
          note: message,
          updatedBy: "stripe_webhook",
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  );
}

async function handleExpiredCheckoutSession(session, reason = "Stripe checkout session expired") {
  const orderId = session.metadata?.orderId || session.client_reference_id;
  if (!orderId) return null;

  const now = new Date();
  const cancellationReason =
    reason === "Stripe checkout session expired"
      ? "Stripe checkout session expired before payment completion"
      : reason;

  const transactionSession = await mongoose.startSession();
  let expiredOrderId = null;

  try {
    await transactionSession.withTransaction(async () => {
      const order = await Order.findOneAndUpdate(
        {
          _id: orderId,
          paymentStatus: { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED] },
          $or: [{ stripeSessionId: null }, { stripeSessionId: session.id }],
        },
        {
          $set: {
            paymentStatus: PAYMENT_STATUS.FAILED,
            orderStatus: ORDER_STATUS.CANCELLED,
            stripeSessionId: session.id,
            cancellation: {
              isCancelled: true,
              cancelledAt: now,
              reason: cancellationReason,
              cancelledBy: "system",
            },
          },
          $push: {
            statusHistory: {
              status: ORDER_STATUS.CANCELLED,
              note: reason,
              updatedBy: "stripe_webhook",
              timestamp: now,
            },
          },
        },
        { new: true, session: transactionSession },
      );

      if (!order) return;
      expiredOrderId = order._id;
      if (order.inventoryDeducted) {
        await restoreOrderInventory(order._id, transactionSession);
      }
      // Release coupon reservation (idempotent — no-op if already released or redeemed)
      await releaseCouponReservation(order._id, transactionSession);
    });
  } finally {
    await transactionSession.endSession();
  }

  return expiredOrderId ? Order.findById(expiredOrderId) : null;
}

/**
 * Create a Stripe Checkout Session for an Order
 * NEVER trust frontend prices; line items are constructed purely from server order records.
 */
export async function createStripeCheckoutSession({ order, origin }) {
  await connectDB();

  if (order.stripeSessionId) {
    const existingSession = await stripe.checkout.sessions.retrieve(
      order.stripeSessionId,
    );
    if (existingSession.status === "open" && existingSession.url) {
      return {
        sessionId: existingSession.id,
        sessionUrl: existingSession.url,
      };
    }

    const error = new Error(
      "This checkout attempt already has a closed Stripe session. Start a new checkout attempt.",
    );
    error.status = 409;
    throw error;
  }

  const baseUrl = origin || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Build Stripe line items from order items
  const lineItems = order.items.map((item) => {
    const itemData = {
      price_data: {
        currency: order.currency || "usd",
        product_data: {
          name: item.name,
          description: `Size: ${item.size || "Standard"} | Color: ${item.color || "Standard"}${
            item.sku ? ` | SKU: ${item.sku}` : ""
          }`,
        },
        unit_amount: Math.round(item.price * 100), // Stripe expects amounts in cents
      },
      quantity: item.quantity,
    };

    if (item.image && item.image.startsWith("http")) {
      itemData.price_data.product_data.images = [item.image];
    }

    return itemData;
  });

  // Add shipping as a line item if applicable
  if (order.shippingFee && order.shippingFee > 0) {
    lineItems.push({
      price_data: {
        currency: order.currency || "usd",
        product_data: {
          name: "Standard Shipping & Handling",
          description: "Insured home delivery",
        },
        unit_amount: Math.round(order.shippingFee * 100),
      },
      quantity: 1,
    });
  }

  // Add tax as a line item if applicable
  if (order.tax && order.tax > 0) {
    lineItems.push({
      price_data: {
        currency: order.currency || "usd",
        product_data: {
          name: "Estimated Sales Tax (8%)",
        },
        unit_amount: Math.round(order.tax * 100),
      },
      quantity: 1,
    });
  }

  // Handle discount if applied via one-time Stripe coupon so Stripe total matches server totalAmount
  let discounts;
  if (order.discount && order.discount > 0) {
    const coupon = await stripe.coupons.create({
      amount_off: Math.round(order.discount * 100),
      currency: order.currency || "usd",
      duration: "once",
      name: `Order Discount (${order.orderNumber})`,
    }, {
      idempotencyKey: `checkout-discount-${order._id}`,
    });
    discounts = [{ coupon: coupon.id }];
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    mode: "payment",
    line_items: lineItems,
    ...(discounts ? { discounts } : {}),
    customer_email: order.shippingAddress?.email || undefined,
    client_reference_id: order._id.toString(),
    metadata: {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      userId: order.user ? order.user.toString() : "guest",
    },
    payment_intent_data: {
      metadata: {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
      },
    },
    success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}&order_id=${order._id}`,
    cancel_url: `${baseUrl}/checkout/cancel?order_id=${order._id}`,
  }, {
    idempotencyKey: `checkout-session-${order._id}`,
  });

  // Link session ID to the order
  order.stripeSessionId = session.id;
  await order.save();

  return {
    sessionId: session.id,
    sessionUrl: session.url,
  };
}

/**
 * Process verified Stripe webhook events idempotently
 */
export async function handleStripeWebhookEvent(event) {
  await connectDB();

  const eventId = event.id;
  const eventType = event.type;
  const claim = await claimWebhookEvent(event);
  if (claim.alreadyProcessed) {
    console.log(`[Stripe Webhook] Event ${eventId} (${eventType}) was already processed. Skipping.`);
    return { alreadyProcessed: true };
  }

  try {
    let orderId = null;

    switch (eventType) {
      case "checkout.session.completed": {
        const session = event.data.object;
        orderId = session.metadata?.orderId || session.client_reference_id;

        if (!orderId) {
          console.warn("[Stripe Webhook] checkout.session.completed missing orderId in metadata");
          break;
        }

        if (session.payment_status !== "paid") {
          const order = await setStripeSessionDetails(orderId, session);
          if (!order) throw new Error(`Order ${orderId} referenced in webhook not found`);
          break;
        }

        await confirmOrderPayment({
          orderId,
          sessionId: session.id,
          paymentIntentId: getPaymentIntentId(session.payment_intent),
          note: "Payment confirmed via Stripe Checkout",
        });
        break;
      }

      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        orderId = session.metadata?.orderId || session.client_reference_id;
        if (!orderId) break;

        if (session.payment_status === "paid") {
          await confirmOrderPayment({
            orderId,
            sessionId: session.id,
            paymentIntentId: getPaymentIntentId(session.payment_intent),
            note: "Asynchronous payment confirmed via Stripe Checkout",
          });
        } else {
          const order = await setStripeSessionDetails(orderId, session);
          if (!order) throw new Error(`Order ${orderId} referenced in webhook not found`);
        }
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object;
        orderId = session.metadata?.orderId || session.client_reference_id;
        const order = await handleExpiredCheckoutSession(session);
        if (order) orderId = order._id;
        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object;
        orderId = session.metadata?.orderId || session.client_reference_id;
        const order = await handleExpiredCheckoutSession(
          session,
          "Stripe asynchronous payment failed"
        );
        if (order) orderId = order._id;
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object;
        const paymentIntentId = paymentIntent.id;
        let order = paymentIntent.metadata?.orderId
          ? await Order.findById(paymentIntent.metadata.orderId)
          : null;
        order =
          order ||
          (await Order.findOne({
            $or: [
              { stripePaymentIntentId: paymentIntentId },
              { stripeSessionId: paymentIntent.metadata?.sessionId },
            ],
          }));

        if (order) {
          orderId = order._id;
          await markOrderPaymentFailed({
            orderId,
            paymentIntentId,
            message: `Payment failed: ${paymentIntent.last_payment_error?.message || "Card declined"}`,
          });
        }
        break;
      }

      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object;
        if (paymentIntent.status !== "succeeded") break;

        let order = paymentIntent.metadata?.orderId
          ? await Order.findById(paymentIntent.metadata.orderId)
          : null;
        order = order || (await Order.findOne({ stripePaymentIntentId: paymentIntent.id }));
        if (!order) {
          throw new Error(`Order for Stripe PaymentIntent ${paymentIntent.id} was not found`);
        }

        orderId = order._id;
        await confirmOrderPayment({
          orderId,
          paymentIntentId: paymentIntent.id,
          note: "Payment confirmed via Stripe PaymentIntent",
        });
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object;
        const paymentIntentId = charge.payment_intent;

        if (paymentIntentId) {
          const order = await Order.findOne({ stripePaymentIntentId: paymentIntentId });
          if (order) {
            const refundedAmount = Number(((charge.amount_refunded || 0) / 100).toFixed(2));
            const latestRefundId = charge.refunds?.data?.[0]?.id || null;

            // Avoid duplicate logs/overwrites if processStripeRefund already recorded this refund
            if (
              latestRefundId &&
              order.refund?.stripeRefundId === latestRefundId &&
              Number(order.refund?.amount || 0) >= refundedAmount
            ) {
              orderId = order._id;
              break;
            }

            const isFullRefund = charge.refunded || refundedAmount >= order.totalAmount - 0.009;

            order.paymentStatus = isFullRefund
              ? PAYMENT_STATUS.REFUNDED
              : PAYMENT_STATUS.PARTIALLY_REFUNDED;
            order.refund = {
              isRefunded: true,
              refundedAt: new Date(),
              amount: refundedAmount,
              reason: order.refund?.reason || "Processed via Stripe",
              stripeRefundId: latestRefundId || order.refund?.stripeRefundId || null,
            };

            if (isFullRefund) {
              if (order.orderStatus !== ORDER_STATUS.CANCELLED) {
                order.orderStatus = ORDER_STATUS.CANCELLED;
                order.cancellation = {
                  isCancelled: true,
                  cancelledAt: new Date(),
                  reason: order.cancellation?.reason || "Full refund issued via Stripe",
                  cancelledBy: "system",
                };
              }
            }

            order.statusHistory.push({
              status: order.orderStatus,
              note: `Stripe refund registered: $${refundedAmount.toFixed(2)} (${
                isFullRefund ? "Full" : "Partial"
              })${isFullRefund ? " — inventory was not restocked automatically" : ""}`,
              updatedBy: "stripe_webhook",
              timestamp: new Date(),
            });

            await order.save();
            orderId = order._id;
          }
        }
        break;
      }

      default:
        // Ignore unhandled events
        break;
    }

    const completed = await WebhookEvent.updateOne(
      {
        eventId,
        status: "processing",
        processingToken: claim.processingToken,
      },
      {
        $set: {
          status: "processed",
          orderId,
          processingStartedAt: null,
          processingToken: null,
          error: null,
        },
      }
    );
    if (completed.modifiedCount !== 1) {
      throw new Error(`Stripe webhook processing lease expired for event ${eventId}`);
    }

    return { success: true };
  } catch (err) {
    await WebhookEvent.updateOne(
      {
        eventId,
        status: "processing",
        processingToken: claim.processingToken,
      },
      {
        $set: {
          status: "failed",
          processingStartedAt: null,
          processingToken: null,
          error: err.message,
        },
      }
    );
    throw err;
  }
}

/**
 * Admin: Issue refund via Stripe API and update Order records
 */
export async function processStripeRefund({ orderId, amount, reason, adminUser }) {
  await connectDB();

  const order = await Order.findById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  if (![PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(order.paymentStatus)) {
    throw new Error(`Cannot refund order with payment status: ${order.paymentStatus}`);
  }

  const alreadyRefunded = Number(order.refund?.amount || 0);
  const remainingRefundable = Math.max(0, Number((order.totalAmount - alreadyRefunded).toFixed(2)));
  if (remainingRefundable <= 0) {
    throw new Error("Order has already been fully refunded");
  }

  const requestedAmount =
    amount !== undefined && amount !== null && amount !== ""
      ? Number(amount)
      : remainingRefundable;

  if (Number.isNaN(requestedAmount) || requestedAmount <= 0) {
    throw new Error("Refund amount must be a positive number");
  }

  if (requestedAmount > remainingRefundable + 0.001) {
    throw new Error(
      `Refund amount ($${requestedAmount.toFixed(2)}) exceeds remaining refundable balance ($${remainingRefundable.toFixed(2)})`
    );
  }

  const refundAmount = Math.min(remainingRefundable, Number(requestedAmount.toFixed(2)));
  const newTotalRefunded = Number((alreadyRefunded + refundAmount).toFixed(2));
  const isFullRefund = newTotalRefunded >= order.totalAmount - 0.009;

  let stripeRefundId = order.refund?.stripeRefundId || null;
  if (order.paymentMethod === "stripe") {
    if (!order.stripePaymentIntentId) {
      throw new Error("Stripe order does not have a linked Payment Intent ID");
    }

    const idempotencyKey = `refund-${order._id}-${Math.round(alreadyRefunded * 100)}-${Math.round(refundAmount * 100)}`;
    const stripeRefund = await stripe.refunds.create(
      {
        payment_intent: order.stripePaymentIntentId,
        amount: Math.round(refundAmount * 100),
        reason: "requested_by_customer",
      },
      { idempotencyKey }
    );
    stripeRefundId = stripeRefund.id;
  }

  try {
    order.paymentStatus = isFullRefund
      ? PAYMENT_STATUS.REFUNDED
      : PAYMENT_STATUS.PARTIALLY_REFUNDED;
    order.refund = {
      isRefunded: true,
      refundedAt: new Date(),
      amount: newTotalRefunded,
      reason: reason?.trim() || "Admin approved refund",
      stripeRefundId,
    };

    if (isFullRefund) {
      if (order.orderStatus !== ORDER_STATUS.CANCELLED) {
        order.orderStatus = ORDER_STATUS.CANCELLED;
        order.cancellation = {
          isCancelled: true,
          cancelledAt: new Date(),
          reason: reason?.trim() || "Cancelled due to full refund",
          cancelledBy: "admin",
        };
      }
    }

    order.statusHistory.push({
      status: order.orderStatus,
      note: `Refund of $${refundAmount.toFixed(2)} (${isFullRefund ? "Full" : "Partial"}) processed by ${
        adminUser.name || adminUser.email
      }. Reason: ${reason?.trim() || "N/A"}${
        isFullRefund ? " Inventory was not restocked automatically." : ""
      }`,
      updatedBy: `admin (${adminUser.email})`,
      timestamp: new Date(),
    });

    await order.save();
    return order.toSafeObject();
  } catch (dbErr) {
    console.error(
      `[Refund DB Sync Error] Stripe refund ${stripeRefundId || "N/A"} succeeded for order ${order._id}, but database save failed:`,
      dbErr
    );
    throw new Error(
      `Payment refund (${stripeRefundId || "manual"}) succeeded, but saving the order record failed. Please refresh and verify order status.`
    );
  }
}
