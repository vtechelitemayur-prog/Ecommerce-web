import mongoose from "mongoose";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import {
  loadCart,
  removeCartItem,
  emptyCart,
  buildAdminCart,
} from "@/services/cart/cart.service";
import { authorizeAdminRequest } from "./rbac.helpers";

function rethrowPrerenderInterruption(error) {
  if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
}

/**
 * Confirms the target id belongs to an end-customer account. Admin cart
 * operations are always scoped to a customer, never to staff accounts.
 */
async function resolveCustomer(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { response: jsonError("Invalid customer ID", 400) };
  }

  await connectDB();
  const customer = await User.findOne({ _id: id, role: "customer" })
    .select("_id")
    .lean();
  if (!customer) return { response: jsonError("Customer not found", 404) };

  return { customerId: customer._id.toString() };
}

/**
 * GET /api/admin/customers/[id]/cart
 * Read-only view of a customer's active cart.
 */
export async function getCustomerCart(request, context) {
  try {
    const authorization = await authorizeAdminRequest(request, "customers.view");
    if (authorization.response) return authorization.response;

    const { id } = await context.params;
    const resolved = await resolveCustomer(id);
    if (resolved.response) return resolved.response;

    const cart = await loadCart(resolved.customerId);
    return jsonSuccess({ cart: await buildAdminCart(cart) });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Get Customer Cart Error]:", error);
    return jsonError("Failed to retrieve customer cart", 500);
  }
}

/**
 * DELETE /api/admin/customers/[id]/cart
 * Removes a single item when `?itemId=` is supplied, otherwise clears the whole
 * cart. Product stock is never modified.
 */
export async function deleteCustomerCart(request, context) {
  try {
    const authorization = await authorizeAdminRequest(
      request,
      "customers.edit",
    );
    if (authorization.response) return authorization.response;

    const { id } = await context.params;
    const resolved = await resolveCustomer(id);
    if (resolved.response) return resolved.response;

    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get("itemId");

    let cart;
    if (itemId) {
      if (!mongoose.Types.ObjectId.isValid(itemId)) {
        return jsonError("Invalid cart item", 400);
      }
      cart = await removeCartItem(resolved.customerId, itemId);
    } else {
      cart = await emptyCart(resolved.customerId);
    }

    return jsonSuccess({ cart: await buildAdminCart(cart) });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Delete Customer Cart Error]:", error);
    return jsonError("Failed to update customer cart", 500);
  }
}
