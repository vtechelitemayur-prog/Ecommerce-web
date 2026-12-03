import { authenticateRequest, hasPermission } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { ORDER_STATUS } from "@/models/Order";
import {
  validateAdminStatusUpdate,
  validateAdminRefund,
  validateCancelOrderInput,
  validateAdminOrdersQuery,
} from "@/validators/orders";
import {
  getAdminOrders,
  getOrderByIdOrNumber,
  updateOrderStatusAdmin,
} from "@/services/orders/orders.service";
import { processStripeRefund } from "@/services/orders/stripe.service";

/**
 * GET /api/admin/orders
 * Returns all orders with filtering, search, and pagination for Admin
 */
export async function listAllOrders(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (!hasPermission(authResult.user, "orders.view")) {
      return jsonError("Forbidden: Order viewing permission required", 403);
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);
    const search = searchParams.get("search") || "";
    const orderStatus = searchParams.get("orderStatus") || "";
    const paymentStatus = searchParams.get("paymentStatus") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";
    const sort = searchParams.get("sort") || "newest";
    const includeStats = searchParams.get("includeStats") !== "false";

    const queryValidationError = validateAdminOrdersQuery({ startDate, endDate });
    if (queryValidationError) {
      return jsonError(queryValidationError, 400);
    }

    const data = await getAdminOrders({
      page,
      limit,
      search,
      orderStatus,
      paymentStatus,
      startDate,
      endDate,
      sort,
      includeStats,
    });
    return jsonSuccess(data);
  } catch (error) {
    console.error("[Admin List Orders Error]:", error);
    return jsonError(error.message || "Failed to retrieve orders", 500);
  }
}

/**
 * GET /api/admin/orders/[id]
 * Returns single order details for Admin
 */
export async function getAdminOrder(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (!hasPermission(authResult.user, "orders.view")) {
      return jsonError("Forbidden: Order viewing permission required", 403);
    }

    const params = await context.params;
    const { id } = params;

    const order = await getOrderByIdOrNumber(id);
    if (!order) {
      return jsonError("Order not found", 404);
    }

    const safeOrder = order.toSafeObject();
    if (order.user && typeof order.user === "object" && order.user._id) {
      safeOrder.user = {
        id: order.user._id.toString(),
        name: order.user.name,
        email: order.user.email,
      };
    }

    return jsonSuccess({ order: safeOrder });
  } catch (error) {
    console.error("[Admin Get Order Error]:", error);
    return jsonError(error.message || "Failed to retrieve order", 500);
  }
}

/**
 * PATCH /api/admin/orders/[id]/status
 * Update order status with optional notes
 */
export async function updateOrderStatus(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (!hasPermission(authResult.user, "orders.update")) {
      return jsonError("Forbidden: Order update permission required", 403);
    }

    const params = await context.params;
    const { id } = params;

    const body = await request.json().catch(() => null);
    const validationError = validateAdminStatusUpdate(body);
    if (validationError) {
      return jsonError(validationError, 400);
    }

    const updatedOrder = await updateOrderStatusAdmin(
      id,
      body.status,
      body.note,
      authResult.user
    );

    return jsonSuccess({
      message: `Order status successfully changed to ${body.status}`,
      order: updatedOrder,
    });
  } catch (error) {
    console.error("[Admin Update Order Status Error]:", error);
    return jsonError(error.message || "Failed to update order status", 400);
  }
}

/**
 * POST /api/admin/orders/[id]/cancel
 * Cancel order as admin
 */
export async function cancelOrderAdmin(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (!hasPermission(authResult.user, "orders.cancel")) {
      return jsonError("Forbidden: Order cancellation permission required", 403);
    }

    const params = await context.params;
    const { id } = params;

    const body = await request.json().catch(() => ({}));
    const validationError = validateCancelOrderInput(body);
    if (validationError) {
      return jsonError(validationError, 400);
    }

    const updatedOrder = await updateOrderStatusAdmin(
      id,
      ORDER_STATUS.CANCELLED,
      body.reason || "Cancelled by administrator",
      authResult.user
    );

    return jsonSuccess({
      message: "Order successfully cancelled and inventory restored if applicable",
      order: updatedOrder,
    });
  } catch (error) {
    console.error("[Admin Cancel Order Error]:", error);
    return jsonError(error.message || "Failed to cancel order", 400);
  }
}

/**
 * POST /api/admin/orders/[id]/refund
 * Issue refund through Stripe and update database
 */
export async function refundOrderAdmin(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (!hasPermission(authResult.user, "orders.refund")) {
      return jsonError("Forbidden: Order refund permission required", 403);
    }

    const params = await context.params;
    const { id } = params;

    const body = await request.json().catch(() => ({}));
    const validationError = validateAdminRefund(body);
    if (validationError) {
      return jsonError(validationError, 400);
    }

    const updatedOrder = await processStripeRefund({
      orderId: id,
      amount: body.amount,
      reason: body.reason,
      adminUser: authResult.user,
    });

    return jsonSuccess({
      message: "Refund processed successfully via Stripe",
      order: updatedOrder,
    });
  } catch (error) {
    console.error("[Admin Refund Order Error]:", error);
    return jsonError(error.message || "Failed to process refund", 400);
  }
}
