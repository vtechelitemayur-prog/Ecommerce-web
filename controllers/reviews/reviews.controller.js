import { revalidatePath } from "next/cache";
import { authenticateRequest } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import {
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadToCloudinary,
} from "@/lib/cloudinary";
import {
  REVIEW_IMAGE_FOLDER,
  validateReviewInput,
} from "@/validators/reviews";
import {
  createCustomerReview,
  deleteCustomerReview,
  getCustomerReviews,
  getProductPublicReviews,
  isReviewImageReferenced,
  toggleHelpfulVote,
  updateCustomerReview,
} from "@/services/reviews/reviews.service";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
  "image/avif",
];

function rethrowPrerenderInterruption(error) {
  if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
}

function revalidateProductPages(productId, productSlug) {
  try {
    revalidatePath("/");
    revalidatePath("/products");
    if (productId) revalidatePath(`/products/${productId}`);
    if (productSlug) revalidatePath(`/products/${productSlug}`);
  } catch (error) {
    console.warn("Revalidation warning on review change:", error);
  }
}

export async function getProductReviewsController(request, context) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "8", 10) || 8));
    const sort = searchParams.get("sort")?.trim() || "newest";
    const ratingParam = searchParams.get("rating");
    const parsedRating = ratingParam ? parseInt(ratingParam, 10) : null;

    let currentUserId = null;
    try {
      const authResult = await authenticateRequest(request);
      if (authResult.authenticated) {
        currentUserId = authResult.user.id;
      }
    } catch {
      // Unauthenticated browsing must remain unaffected
    }

    const result = await getProductPublicReviews({
      productIdentifier: id,
      page,
      limit,
      sort,
      rating: Number.isInteger(parsedRating) ? parsedRating : null,
      currentUserId,
    });

    return jsonSuccess(result);
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Get Product Reviews Error]:", error);
    return jsonError(error.message || "Failed to load reviews", error.status || 500);
  }
}

export async function createProductReviewController(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const validationError = validateReviewInput(body, { partial: false });
    if (validationError) {
      return jsonError(validationError, 400);
    }

    const review = await createCustomerReview({
      userId: authResult.user.id,
      productIdentifier: id,
      payload: body,
    });

    return jsonSuccess(
      {
        message: "Your review has been submitted and is awaiting moderation.",
        review,
      },
      201,
    );
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Create Review Error]:", error);
    return jsonError(
      error.message || "Could not submit review",
      error.status || 500,
    );
  }
}

export async function getMyReviewsController(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "10", 10) || 10));
    const status = searchParams.get("status")?.trim() || "all";

    const result = await getCustomerReviews({
      userId: authResult.user.id,
      page,
      limit,
      status,
    });

    return jsonSuccess(result);
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Get My Reviews Error]:", error);
    return jsonError(error.message || "Failed to fetch your reviews", 500);
  }
}

export async function updateReviewController(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const validationError = validateReviewInput(body, { partial: true });
    if (validationError) {
      return jsonError(validationError, 400);
    }

    const result = await updateCustomerReview({
      reviewId: id,
      userId: authResult.user.id,
      payload: body,
    });

    revalidateProductPages(result.productId, result.productSlug);

    return jsonSuccess({
      message: "Review updated and submitted for re-approval.",
      review: result.review,
    });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Update Review Error]:", error);
    return jsonError(
      error.message || "Failed to update review",
      error.status || 500,
    );
  }
}

export async function deleteReviewController(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const { id } = await context.params;
    const deletedInfo = await deleteCustomerReview({
      reviewId: id,
      userId: authResult.user.id,
    });

    revalidateProductPages(deletedInfo?.productId, deletedInfo?.productSlug);

    return jsonSuccess({
      message: "Review deleted successfully",
    });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Delete Review Error]:", error);
    return jsonError(
      error.message || "Failed to delete review",
      error.status || 500,
    );
  }
}

export async function toggleHelpfulVoteController(request, context) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const { id } = await context.params;
    const result = await toggleHelpfulVote({
      reviewId: id,
      userId: authResult.user.id,
    });

    return jsonSuccess(result);
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Helpful Vote Error]:", error);
    return jsonError(
      error.message || "Failed to update helpful vote",
      error.status || 500,
    );
  }
}

export async function uploadReviewImageController(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return jsonError("Invalid form data submission", 400);
    }

    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return jsonError("No image file provided", 400);
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return jsonError(
        `Invalid file type (${file.type}). Allowed types: JPG, PNG, WEBP, AVIF`,
        400,
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return jsonError("Image size exceeds 5MB limit", 400);
    }

    if (!isCloudinaryConfigured()) {
      return jsonError(
        "Image uploads are currently unavailable. Please try again later.",
        503,
        { unconfigured: true },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploadResult = await uploadToCloudinary(buffer, {
      folder: REVIEW_IMAGE_FOLDER,
    });

    return jsonSuccess(
      {
        message: "Review image uploaded",
        image: {
          url: uploadResult.url,
          publicId: uploadResult.publicId,
          alt: file.name.replace(/\.[^/.]+$/, "").slice(0, 160),
        },
      },
      201,
    );
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Review Upload Error]:", error);
    return jsonError(error.message || "Failed to upload image", 500);
  }
}

export async function deleteUnsavedReviewImageController(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const body = await request.json().catch(() => null);
    const publicId =
      typeof body?.publicId === "string" ? body.publicId.trim() : "";

    if (!publicId || !publicId.startsWith(`${REVIEW_IMAGE_FOLDER}/`)) {
      return jsonError("Invalid review image identifier", 400);
    }

    const inUse = await isReviewImageReferenced(publicId);
    if (inUse) {
      return jsonError(
        "Saved review images are cleaned up when updating or deleting the review",
        409,
      );
    }

    await deleteFromCloudinary(publicId);
    return jsonSuccess({ message: "Temporary review image removed" });
  } catch (error) {
    rethrowPrerenderInterruption(error);
    console.error("[Delete Unsaved Review Image Error]:", error);
    return jsonError("Failed to remove image", 500);
  }
}
