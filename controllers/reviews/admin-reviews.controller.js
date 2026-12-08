import { revalidatePath } from "next/cache";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { authorizeAdminRequest } from "@/controllers/admin/rbac.helpers";
import { validateAdminReplyInput } from "@/validators/reviews";
import {
  deleteAdminReviewReply,
  deleteReviewAdmin,
  getAdminReviewAnalytics,
  getAdminReviewById,
  listAdminReviews,
  saveAdminReviewReply,
} from "@/services/reviews/admin-reviews.service";

function rethrowPrerenderInterruption(error) {
  if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
}

function revalidateProductStorefront(productId, productSlug) {
  try {
    revalidatePath("/");
    revalidatePath("/products");
    if (productId) revalidatePath(`/products/${productId}`);
    if (productSlug) revalidatePath(`/products/${productSlug}`);
  } catch (error) {
    console.warn("Storefront revalidation warning:", error);
  }
}

export async function listAdminReviewsController(request) {
  try {
    const authorization = await authorizeAdminRequest(request, "reviews.view");
    if (authorization.response) return authorization.response;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "15", 10) || 15));
    const replyStatus = searchParams.get("replyStatus")?.trim() || "all";
    const rating = searchParams.get("rating")?.trim() || "all";
    const verified = searchParams.get("verified")?.trim() || "all";
    const search = searchParams.get("search")?.trim() || "";
    const sort = searchParams.get("sort")?.trim() || "newest";

    const result = await listAdminReviews({
      page,
      limit,
      replyStatus,
      rating,
      verified,
      search,
      sort,
    });

    return jsonSuccess(result);
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin List Reviews Error]:", error);
    return jsonError(
      error.message || "Failed to load reviews",
      error.status || 500,
    );
  }
}

export async function getAdminReviewByIdController(request, context) {
  try {
    const authorization = await authorizeAdminRequest(request, "reviews.view");
    if (authorization.response) return authorization.response;

    const { id } = await context.params;
    const review = await getAdminReviewById(id);

    return jsonSuccess({ review });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Get Review Error]:", error);
    return jsonError(
      error.message || "Failed to load review details",
      error.status || 500,
    );
  }
}

export async function replyAdminReviewController(request, context) {
  try {
    const authorization = await authorizeAdminRequest(
      request,
      "reviews.reply",
    );
    if (authorization.response) return authorization.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const validationError = validateAdminReplyInput(body);
    if (validationError) {
      return jsonError(validationError, 400);
    }

    const action =
      typeof body.action === "string"
        ? body.action.trim().toLowerCase()
        : "save";

    const result =
      action === "delete"
        ? await deleteAdminReviewReply({ reviewId: id })
        : await saveAdminReviewReply({
            reviewId: id,
            message: body.message,
            adminUser: authorization.user,
          });

    revalidateProductStorefront(result.productId, result.productSlug);

    return jsonSuccess({
      message:
        action === "delete"
          ? "Store reply deleted"
          : "Store reply saved",
      review: result.review,
    });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Reply Review Error]:", error);
    return jsonError(
      error.message || "Failed to save store reply",
      error.status || 500,
    );
  }
}

export async function deleteAdminReviewController(request, context) {
  try {
    const authorization = await authorizeAdminRequest(
      request,
      "reviews.delete",
    );
    if (authorization.response) return authorization.response;

    const { id } = await context.params;
    const deletedInfo = await deleteReviewAdmin(id);

    revalidateProductStorefront(deletedInfo?.productId, deletedInfo?.productSlug);

    return jsonSuccess({
      message: "Review permanently deleted",
    });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Delete Review Error]:", error);
    return jsonError(
      error.message || "Failed to delete review",
      error.status || 500,
    );
  }
}

export async function getAdminReviewAnalyticsController(request) {
  try {
    const authorization = await authorizeAdminRequest(request, "reviews.view");
    if (authorization.response) return authorization.response;

    const { searchParams } = new URL(request.url);
    const daysParam = parseInt(searchParams.get("days") || "30", 10);
    const days = [7, 30, 90].includes(daysParam) ? daysParam : 30;

    const analytics = await getAdminReviewAnalytics(days);

    return jsonSuccess({ analytics });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Admin Review Analytics Error]:", error);
    return jsonError(
      error.message || "Failed to calculate review analytics",
      error.status || 500,
    );
  }
}
