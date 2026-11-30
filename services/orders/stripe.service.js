import stripe from "@/lib/stripe";
import connectDB from "@/lib/db";
import Order, { ORDER_STATUS, PAYMENT_STATUS } from "@/models/Order";
import WebhookEvent from "@/models/WebhookEvent";
import { deductOrderInventory, restoreOrderInventory } from "./orders.service";

/**
 * Create a Stripe Checkout Session for an Order
 * NEVER trust frontend prices; line items are constructed purely from server order records.
 */
export async function createStripeCheckoutSession({ order, origin }) {
  await connectDB();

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

  // Handle discount if applied (using Stripe discounts or adjusting line items)
  // For maximum compatibility with Stripe Checkout, create session with metadata
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    mode: "payment",
    line_items: lineItems,
    customer_email: order.shippingAddress?.email || undefined,
    client_reference_id: order._id.toString(),
    metadata: {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      userId: order.user ? order.user.toString() : "guest",
    },
    success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}&order_id=${order._id}`,
    cancel_url: `${baseUrl}/checkout/cancel?order_id=${order._id}`,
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

  // 1. Idempotency Check: prevent duplicate event processing
  const existingEvent = await WebhookEvent.findOne({ eventId });
  if (existingEvent && existingEvent.status === "processed") {
    console.log(`[Stripe Webhook] Event ${eventId} (${eventType}) was already processed. Skipping.`);
    return { alreadyProcessed: true };
  }

  // Record event as processing
  const webhookRecord =
    existingEvent ||
    (await WebhookEvent.create({
      eventId,
      eventType,
      status: "processing",
      metadata: { type: eventType },
    }));

  try {
    switch (eventType) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const orderId = session.metadata?.orderId || session.client_reference_id;

        if (!orderId) {
          console.warn("[Stripe Webhook] checkout.session.completed missing orderId in metadata");
          break;
        }

        const order = await Order.findById(orderId);
        if (!order) {
          throw new Error(`Order ${orderId} referenced in webhook not found`);
        }

        // Only update if not already paid
        if (order.paymentStatus !== PAYMENT_STATUS.PAID) {
          order.paymentStatus = PAYMENT_STATUS.PAID;
          order.orderStatus = ORDER_STATUS.CONFIRMED;
          order.stripePaymentIntentId =
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : session.payment_intent?.id || order.stripePaymentIntentId;

          order.statusHistory.push({
            status: ORDER_STATUS.CONFIRMED,
            note: `Payment confirmed via Stripe Checkout (${session.payment_status})`,
            updatedBy: "stripe_webhook",
            timestamp: new Date(),
          });

          await order.save();

          // Deduct inventory safely (idempotent helper)
          await deductOrderInventory(order._id);
        }

        webhookRecord.orderId = order._id;
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object;
        const orderId = session.metadata?.orderId || session.client_reference_id;

        if (orderId) {
          const order = await Order.findById(orderId);
          if (order && order.paymentStatus === PAYMENT_STATUS.PENDING) {
            order.paymentStatus = PAYMENT_STATUS.FAILED;
            order.orderStatus = ORDER_STATUS.CANCELLED;
            order.cancellation = {
              isCancelled: true,
              cancelledAt: new Date(),
              reason: "Stripe checkout session expired before payment completion",
              cancelledBy: "system",
            };
            order.statusHistory.push({
              status: ORDER_STATUS.CANCELLED,
              note: "Stripe checkout session expired",
              updatedBy: "stripe_webhook",
              timestamp: new Date(),
            });
            await order.save();
          }
        }
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object;
        const paymentIntentId = paymentIntent.id;

        const order = await Order.findOne({
          $or: [{ stripePaymentIntentId: paymentIntentId }, { stripeSessionId: paymentIntent.metadata?.sessionId }],
        });

        if (order && order.paymentStatus === PAYMENT_STATUS.PENDING) {
          order.paymentStatus = PAYMENT_STATUS.FAILED;
          order.statusHistory.push({
            status: order.orderStatus,
            note: `Payment failed: ${paymentIntent.last_payment_error?.message || "Card declined"}`,
            updatedBy: "stripe_webhook",
            timestamp: new Date(),
          });
          await order.save();
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object;
        const paymentIntentId = charge.payment_intent;

        if (paymentIntentId) {
          const order = await Order.findOne({ stripePaymentIntentId: paymentIntentId });
          if (order) {
            const refundedAmount = (charge.amount_refunded || 0) / 100;
            const isFullRefund = charge.refunded || refundedAmount >= order.totalAmount;

            order.paymentStatus = isFullRefund ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PARTIALLY_REFUNDED;
            order.refund = {
              isRefunded: true,
              refundedAt: new Date(),
              amount: refundedAmount,
              reason: "Processed via Stripe",
              stripeRefundId: charge.refunds?.data?.[0]?.id || null,
            };

            // If fully refunded, cancel order and restore stock
            if (isFullRefund) {
              order.orderStatus = ORDER_STATUS.CANCELLED;
              if (order.inventoryDeducted) {
                await restoreOrderInventory(order._id);
              }
            }

            order.statusHistory.push({
              status: order.orderStatus,
              note: `Stripe refund registered: $${refundedAmount.toFixed(2)} (${
                isFullRefund ? "Full" : "Partial"
              })`,
              updatedBy: "stripe_webhook",
              timestamp: new Date(),
            });

            await order.save();
          }
        }
        break;
      }

      default:
        // Ignore unhandled events
        break;
    }

    webhookRecord.status = "processed";
    await webhookRecord.save();
    return { success: true };
  } catch (err) {
    webhookRecord.status = "failed";
    webhookRecord.error = err.message;
    await webhookRecord.save();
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

  if (order.paymentStatus !== PAYMENT_STATUS.PAID) {
    throw new Error(`Cannot refund order with payment status: ${order.paymentStatus}`);
  }

  let stripeRefundId = null;
  if (order.paymentMethod === "stripe") {
    if (!order.stripePaymentIntentId) {
      throw new Error("Stripe order does not have a linked Payment Intent ID");
    }
    // Trigger refund with Stripe
    const stripeRefund = await stripe.refunds.create({
      payment_intent: order.stripePaymentIntentId,
      amount: Math.round(refundAmount * 100),
      reason: "requested_by_customer",
    });
    stripeRefundId = stripeRefund.id;
  }

  const isFullRefund = refundAmount >= order.totalAmount;
  order.paymentStatus = isFullRefund ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PARTIALLY_REFUNDED;
  order.refund = {
    isRefunded: true,
    refundedAt: new Date(),
    amount: refundAmount,
    reason: reason || "Admin approved refund",
    stripeRefundId,
  };

  if (isFullRefund) {
    order.orderStatus = ORDER_STATUS.CANCELLED;
    if (order.inventoryDeducted) {
      await restoreOrderInventory(order._id);
    }
  }

  order.statusHistory.push({
    status: order.orderStatus,
    note: `Refund of $${refundAmount.toFixed(2)} processed by ${
      adminUser.name || adminUser.email
    }. Reason: ${reason || "N/A"}`,
    updatedBy: `admin (${adminUser.email})`,
    timestamp: new Date(),
  });

  await order.save();
  return order.toSafeObject();
}
