import { authenticateRequest, hasPermission } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { validateCreateCoupon, validateUpdateCoupon, validateCouponValidateInput } from "@/validators/coupons";
import {
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getAdminCoupons,
  getCouponById,
  getRedemptions,
  getCouponAnalytics,
  validateCoupon,
} from "@/services/coupons/coupon.service";
import Product from "@/models/Product";
import connectDB from "@/lib/db";
import { CACHE_NS, invalidateCache } from "@/lib/cache";

// ─── Admin: List coupons ─────────────────────────────────────────────────────

export async function listCoupons(request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);
    if (!hasPermission(auth.user, "coupons.view")) return jsonError("Forbidden", 403);

    const { searchParams } = new URL(request.url);
    const result = await getAdminCoupons({
      page: searchParams.get("page") || 1,
      limit: searchParams.get("limit") || 20,
      search: searchParams.get("search") || "",
      status: searchParams.get("status") || "",
      discountType: searchParams.get("discountType") || "",
      sort: searchParams.get("sort") || "newest",
    });

    return jsonSuccess(result);
  } catch (err) {
    console.error("[List Coupons Error]:", err);
    return jsonError(err.message || "Failed to retrieve coupons", 500);
  }
}

// ─── Admin: Create coupon ────────────────────────────────────────────────────

export async function createCouponHandler(request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);
    if (!hasPermission(auth.user, "coupons.create")) return jsonError("Forbidden", 403);

    const body = await request.json().catch(() => null);
    const validationError = validateCreateCoupon(body);
    if (validationError) return jsonError(validationError, 400);

    const coupon = await createCoupon(body, auth.user.id);
    await invalidateCache(CACHE_NS.coupons);
    return jsonSuccess({ coupon }, 201);
  } catch (err) {
    console.error("[Create Coupon Error]:", err);
    if (err.code === 11000) return jsonError("A coupon with this code already exists", 409);
    return jsonError(err.message || "Failed to create coupon", err.status || 500);
  }
}

// ─── Admin: Get single coupon ────────────────────────────────────────────────

export async function getCouponHandler(request, context) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);
    if (!hasPermission(auth.user, "coupons.view")) return jsonError("Forbidden", 403);

    const { id } = await context.params;
    const coupon = await getCouponById(id);
    if (!coupon) return jsonError("Coupon not found", 404);

    return jsonSuccess({ coupon });
  } catch (err) {
    console.error("[Get Coupon Error]:", err);
    return jsonError(err.message || "Failed to retrieve coupon", 500);
  }
}

// ─── Admin: Update coupon ────────────────────────────────────────────────────

export async function updateCouponHandler(request, context) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);
    if (!hasPermission(auth.user, "coupons.edit")) return jsonError("Forbidden", 403);

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const validationError = validateUpdateCoupon(body);
    if (validationError) return jsonError(validationError, 400);

    const coupon = await updateCoupon(id, body);
    await invalidateCache(CACHE_NS.coupons);
    return jsonSuccess({ coupon });
  } catch (err) {
    console.error("[Update Coupon Error]:", err);
    return jsonError(err.message || "Failed to update coupon", err.status || 500);
  }
}

// ─── Admin: Delete/archive coupon ───────────────────────────────────────────

export async function deleteCouponHandler(request, context) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);
    if (!hasPermission(auth.user, "coupons.delete")) return jsonError("Forbidden", 403);

    const { id } = await context.params;
    const result = await deleteCoupon(id);
    await invalidateCache(CACHE_NS.coupons);

    return jsonSuccess({
      message: result.archived
        ? "Coupon deactivated (has existing redemptions — preserved for history)"
        : "Coupon deleted successfully",
      ...result,
    });
  } catch (err) {
    console.error("[Delete Coupon Error]:", err);
    return jsonError(err.message || "Failed to delete coupon", err.status || 500);
  }
}

// ─── Admin: Redemption list ──────────────────────────────────────────────────

export async function listRedemptions(request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);
    if (!hasPermission(auth.user, "coupons.view")) return jsonError("Forbidden", 403);

    const { searchParams } = new URL(request.url);
    const result = await getRedemptions({
      page: searchParams.get("page") || 1,
      limit: searchParams.get("limit") || 20,
      couponCode: searchParams.get("couponCode") || "",
      status: searchParams.get("status") || "",
      startDate: searchParams.get("startDate") || "",
      endDate: searchParams.get("endDate") || "",
    });

    return jsonSuccess(result);
  } catch (err) {
    console.error("[List Redemptions Error]:", err);
    return jsonError(err.message || "Failed to retrieve redemptions", 500);
  }
}

// ─── Admin: Analytics ───────────────────────────────────────────────────────

export async function getCouponAnalyticsHandler(request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth.authenticated) return jsonError(auth.error, auth.status);
    if (!hasPermission(auth.user, "coupons.view")) return jsonError("Forbidden", 403);

    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get("days") || "30", 10);
    const analytics = await getCouponAnalytics({ days: isNaN(days) ? 30 : days });

    return jsonSuccess({ analytics });
  } catch (err) {
    console.error("[Coupon Analytics Error]:", err);
    return jsonError(err.message || "Failed to retrieve analytics", 500);
  }
}

// ─── Customer: Validate coupon ───────────────────────────────────────────────

export async function validateCouponHandler(request) {
  try {
    const body = await request.json().catch(() => null);
    const validationError = validateCouponValidateInput(body);
    if (validationError) return jsonError(validationError, 400);

    // Auth is optional — guests can validate too
    const auth = await authenticateRequest(request);
    const customerId = auth.authenticated ? auth.user.id : null;
    const guestIdentifier = body.guestEmail
      ? body.guestEmail.trim().toLowerCase()
      : null;

    // Fetch real product data for items to get server-side prices and categories
    await connectDB();
    const enrichedItems = await Promise.all(
      body.items.map(async (item) => {
        const productId = item.productId || item._id || item.id;
        const product = await Product.findById(productId).lean();
        if (!product) return null;
        const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
        return {
          product: product._id.toString(),
          price: product.price,
          quantity: qty,
          subtotal: parseFloat((product.price * qty).toFixed(2)),
          category: product.category || "",
        };
      })
    );

    const validItems = enrichedItems.filter(Boolean);
    if (validItems.length === 0) {
      return jsonError("No valid products found in cart", 400);
    }

    const shippingFee = body.shippingFee !== undefined ? Number(body.shippingFee) : 0;

    const { coupon, discountAmount, shippingDiscount, eligibleSubtotal } =
      await validateCoupon({
        code: body.code,
        items: validItems,
        shippingFee,
        customerId,
        guestIdentifier,
      });

    return jsonSuccess({
      valid: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      },
      discountAmount,
      shippingDiscount,
      eligibleSubtotal,
    });
  } catch (err) {
    console.error("[Validate Coupon Error]:", err);
    const status = err.status || 400;
    return jsonError(err.message || "Invalid coupon", status);
  }
}
