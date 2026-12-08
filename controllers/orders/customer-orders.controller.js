  import { authenticateRequest, hasPermission } from "@/middleware/auth";
  import { jsonError, jsonSuccess } from "@/lib/api-response";
  import { validateCheckoutInput, validateCancelOrderInput } from "@/validators/orders";
  import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/models/Order";
  import {
    verifyAndCalculateOrderData,
    createOrder,
    getCustomerOrders,
    getOrderByIdOrNumber,
    cancelCustomerOrder,
    restoreOrderInventory,
  } from "@/services/orders/orders.service";
  import { createStripeCheckoutSession } from "@/services/orders/stripe.service";
  import { reserveCoupon, releaseCouponReservation } from "@/services/coupons/coupon.service";
  import { enrichCustomerOrdersWithReviews } from "@/services/reviews/reviews.service";

  /**
   * POST /api/orders/checkout
   * Authenticates customer, calculates server prices & stock, creates pending order & Stripe session
   */
  export async function createCheckout(request) {
    let order;

    try {
      // Authenticate if credentials are provided; allow guest checkout otherwise
      const authResult = await authenticateRequest(request);
      const userId = authResult.authenticated ? authResult.user.id : null;

      const body = await request.json().catch(() => null);
      const validationError = validateCheckoutInput(body);
      if (validationError) {
        return jsonError(validationError, 400);
      }

      const {
        items,
        address,
        paymentMethod = "stripe",
        checkoutRequestId,
        couponCode,
      } = body;

      // 1. Calculate & verify order prices & stock strictly on server
      const orderData = await verifyAndCalculateOrderData({
        userId,
        items,
        address,
        paymentMethod,
        couponCode: couponCode || null,
      });
      orderData.checkoutRequestId = checkoutRequestId.trim();

      // 2. Create pending order in database
      order = await createOrder(orderData);
      if (
        order.paymentStatus !== PAYMENT_STATUS.PENDING ||
        order.orderStatus === ORDER_STATUS.CANCELLED
      ) {
        return jsonError(
          "This checkout attempt is no longer active. Start a new checkout attempt.",
          409,
        );
      }

      // 3. Reserve coupon usage slot (after order exists, before Stripe session)
      if (order.coupon?.couponId) {
        await reserveCoupon({
          couponId: order.coupon.couponId,
          couponCode: order.coupon.code,
          orderId: order._id,
          customerId: userId || null,
          guestIdentifier: userId ? null : address?.email?.trim().toLowerCase() || null,
          discountAmount: order.coupon.discountAmount,
          shippingDiscount: order.coupon.shippingDiscount || 0,
        });
      }

      // 3. Create Stripe Checkout Session only for Stripe orders
      if (order.paymentMethod === PAYMENT_METHOD.STRIPE) {
        const origin = request.headers.get("origin") || request.nextUrl?.origin;
        const { sessionUrl, sessionId } = await createStripeCheckoutSession({
          order,
          origin,
        });

        return jsonSuccess(
          {
            orderId: order._id.toString(),
            orderNumber: order.orderNumber,
            checkoutUrl: sessionUrl,
            sessionId,
            order: order.toSafeObject(),
          },
          201
        );
      }

      return jsonSuccess(
        {
          orderId: order._id.toString(),
          orderNumber: order.orderNumber,
          checkoutUrl: null,
          sessionId: null,
          order: order.toSafeObject(),
        },
        201
      );
    } catch (error) {
      console.error("[Create Checkout Error]:", error);

      if (
        order?.paymentMethod === PAYMENT_METHOD.STRIPE &&
        !order.stripeSessionId &&
        order.paymentStatus === PAYMENT_STATUS.PENDING
      ) {
        try {
          const now = new Date();
          order.paymentStatus = PAYMENT_STATUS.FAILED;
          order.orderStatus = ORDER_STATUS.CANCELLED;
          order.cancellation = {
            isCancelled: true,
            cancelledAt: now,
            reason: "Stripe Checkout session could not be initialized",
            cancelledBy: "system",
          };
          order.statusHistory.push({
            status: ORDER_STATUS.CANCELLED,
            note: "Stripe Checkout session could not be initialized",
            updatedBy: "system",
            timestamp: now,
          });
          if (order.inventoryDeducted) {
            await restoreOrderInventory(order._id);
            order.inventoryDeducted = false;
          }
          // Release coupon reservation on Stripe session creation failure
          if (order.coupon?.couponId) {
            await releaseCouponReservation(order._id, null);
          }
          await order.save();
        } catch (cleanupError) {
          console.error("[Checkout Order Cleanup Error]:", cleanupError);
        }
      }

      return jsonError(error.message || "Failed to process checkout", error.status || 500);
    }
  }

  /**
   * GET /api/orders
   * Returns paginated orders belonging to authenticated customer
   */
  export async function listCustomerOrders(request) {
    try {
      const authResult = await authenticateRequest(request);
      if (!authResult.authenticated) {
        return jsonError(authResult.error, authResult.status);
      }

      const { searchParams } = new URL(request.url);
      const page = parseInt(searchParams.get("page") || "1", 10);
      const limit = parseInt(searchParams.get("limit") || "10", 10);
      const status = searchParams.get("status") || undefined;

      const data = await getCustomerOrders(authResult.user.id, { page, limit, status });
      const enrichedOrders = await enrichCustomerOrdersWithReviews(
        data.orders,
        authResult.user.id,
      );
      return jsonSuccess({ ...data, orders: enrichedOrders });
    } catch (error) {
      console.error("[List Customer Orders Error]:", error);
      return jsonError(error.message || "Failed to retrieve orders", 500);
    }
  }

  /**
   * GET /api/orders/[id]
   * Returns single order details (ownership protected)
   */
  export async function getCustomerOrder(request, context) {
    try {
      const authResult = await authenticateRequest(request);
      if (!authResult.authenticated) {
        return jsonError(authResult.error, authResult.status);
      }

      const params = await context.params;
      const { id } = params;

      const order = await getOrderByIdOrNumber(id);
      if (!order) {
        return jsonError("Order not found", 404);
      }

      // Ownership check: Customer can only view their own order; Admins can view any
      const isOwner =
        order.user &&
        (order.user._id ? order.user._id.toString() : order.user.toString()) === authResult.user.id;
      const isAdmin = hasPermission(authResult.user, "orders.view");

      if (!isOwner && !isAdmin) {
        return jsonError("You are not authorized to view this order", 403);
      }

      const safeOrder = order.toSafeObject();
      if (isOwner) {
        const [enrichedOrder] = await enrichCustomerOrdersWithReviews(
          [safeOrder],
          authResult.user.id,
        );
        return jsonSuccess({ order: enrichedOrder });
      }

      return jsonSuccess({ order: safeOrder });
    } catch (error) {
      console.error("[Get Customer Order Error]:", error);
      return jsonError(error.message || "Failed to retrieve order", 500);
    }
  }

  /**
   * POST /api/orders/[id]/cancel
   * Customer cancels their eligible pending/confirmed order
   */
  export async function cancelOrder(request, context) {
    try {
      const authResult = await authenticateRequest(request);
      if (!authResult.authenticated) {
        return jsonError(authResult.error, authResult.status);
      }

      const params = await context.params;
      const { id } = params;

      const body = await request.json().catch(() => ({}));
      const validationError = validateCancelOrderInput(body);
      if (validationError) {
        return jsonError(validationError, 400);
      }

      const updatedOrder = await cancelCustomerOrder(id, authResult.user.id, body.reason);
      return jsonSuccess({
        message: "Order cancelled successfully. Any reserved inventory has been restored.",
        order: updatedOrder,
      });
    } catch (error) {
      console.error("[Cancel Order Error]:", error);
      const status = error.status || 400;
      return jsonError(error.message || "Failed to cancel order", status);
    }
  }
