import { authenticateRequest } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import {
  loadCart,
  saveCart,
  emptyCart,
  buildStorefrontCart,
} from "@/services/cart/cart.service";

/**
 * GET /api/cart
 * Returns the signed-in customer's persisted cart. Ownership is derived from
 * the authenticated session only.
 */
export async function getCart(request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);

    const cart = await loadCart(auth.user.id);
    return jsonSuccess(await buildStorefrontCart(cart));
  } catch (error) {
    console.error("[Get Cart Error]:", error);
    return jsonError("Failed to retrieve cart", 500);
  }
}

/**
 * PUT /api/cart
 * Replaces the signed-in customer's cart. The client never supplies a user id.
 */
export async function replaceCart(request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);

    const body = await request.json().catch(() => null);
    const cart = await saveCart(auth.user.id, body?.items);
    if (!cart) return jsonError("Cart items must be a valid list", 400);

    return jsonSuccess(await buildStorefrontCart(cart));
  } catch (error) {
    console.error("[Replace Cart Error]:", error);
    return jsonError("Failed to save cart", 500);
  }
}

/**
 * DELETE /api/cart
 * Empties the signed-in customer's cart.
 */
export async function clearCart(request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);

    const cart = await emptyCart(auth.user.id);
    return jsonSuccess(await buildStorefrontCart(cart));
  } catch (error) {
    console.error("[Clear Cart Error]:", error);
    return jsonError("Failed to clear cart", 500);
  }
}
