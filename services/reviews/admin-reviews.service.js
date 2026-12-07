import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Review, { REVIEW_STATUS } from "@/models/Review";
import Product from "@/models/Product";
import User from "@/models/User";
import {
  calculateAverageRatingFromRatings,
  computeReviewAnalyticsData,
} from "@/lib/reviews";
import {
  cleanupCloudinaryReviewImages,
  recalculateProductRating,
  runWithOptionalTransaction,
} from "./reviews.service";

export { computeReviewAnalyticsData };

function adminReviewError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function serializeAdminReview(review) {
  const customer =
    review.user && typeof review.user === "object"
      ? {
          id: review.user._id?.toString() || null,
          name: review.user.name || "Deleted Customer",
          email: review.user.email || "",
          createdAt:
            review.user.createdAt instanceof Date
              ? review.user.createdAt.toISOString()
              : review.user.createdAt || null,
        }
      : null;

  const product =
    review.product && typeof review.product === "object"
      ? {
          id: review.product._id?.toString() || null,
          name: review.product.name || "Deleted Product",
          slug: review.product.slug || "",
          SKU: review.product.SKU || "",
          price: Number(review.product.price) || 0,
          rating: Number(review.product.rating) || 0,
          numReviews:
            Number(review.product.numReviews ?? review.product.reviews) || 0,
          image:
            review.product.images?.[0]?.url ||
            (typeof review.product.images?.[0] === "string"
              ? review.product.images[0]
              : ""),
        }
      : null;

  const order =
    review.order && typeof review.order === "object"
      ? {
          id: review.order._id?.toString() || null,
          orderNumber: review.order.orderNumber || "",
          orderStatus: review.order.orderStatus || "",
          paymentStatus: review.order.paymentStatus || "",
          paymentMethod: review.order.paymentMethod || "",
          totalAmount: Number(review.order.totalAmount) || 0,
          currency: review.order.currency || "usd",
          createdAt:
            review.order.createdAt instanceof Date
              ? review.order.createdAt.toISOString()
              : review.order.createdAt || null,
        }
      : null;

  const moderator =
    review.moderatedBy && typeof review.moderatedBy === "object"
      ? {
          id: review.moderatedBy._id?.toString() || null,
          name: review.moderatedBy.name || "",
          email: review.moderatedBy.email || "",
        }
      : null;

  return {
    id: review._id.toString(),
    _id: review._id.toString(),
    rating: Number(review.rating) || 0,
    title: review.title,
    description: review.description,
    images: Array.isArray(review.images)
      ? review.images.map((img) => ({
          url: img.url,
          publicId: img.publicId,
          alt: img.alt || "",
        }))
      : [],
    status: review.status,
    isVerifiedPurchase: Boolean(review.isVerifiedPurchase),
    helpfulCount: Number(review.helpfulCount) || 0,
    rejectionReason: review.rejectionReason || "",
    moderatedAt:
      review.moderatedAt instanceof Date
        ? review.moderatedAt.toISOString()
        : review.moderatedAt || null,
    moderatedBy: moderator,
    customer,
    product,
    order,
    createdAt:
      review.createdAt instanceof Date
        ? review.createdAt.toISOString()
        : review.createdAt || null,
    updatedAt:
      review.updatedAt instanceof Date
        ? review.updatedAt.toISOString()
        : review.updatedAt || null,
  };
}

/**
 * Computes all-time moderation dashboard overview statistics using simple queries & JS.
 */
export async function computeAdminReviewOverviewStats() {
  const allReviews = await Review.find({})
    .select("rating status isVerifiedPurchase createdAt")
    .lean();

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const startOfMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );

  let approvedReviews = 0;
  let pendingReviews = 0;
  let rejectedReviews = 0;
  let verifiedPurchaseReviews = 0;
  let reviewsToday = 0;
  let reviewsThisMonth = 0;
  const approvedRatings = [];

  for (const review of allReviews) {
    if (review.status === REVIEW_STATUS.APPROVED) {
      approvedReviews += 1;
      approvedRatings.push(review.rating);
    } else if (review.status === REVIEW_STATUS.PENDING) {
      pendingReviews += 1;
    } else if (review.status === REVIEW_STATUS.REJECTED) {
      rejectedReviews += 1;
    }

    if (review.isVerifiedPurchase) {
      verifiedPurchaseReviews += 1;
    }

    const createdAt = review.createdAt ? new Date(review.createdAt) : null;
    if (createdAt && !Number.isNaN(createdAt.getTime())) {
      if (createdAt >= startOfToday) reviewsToday += 1;
      if (createdAt >= startOfMonth) reviewsThisMonth += 1;
    }
  }

  const { averageRating } = calculateAverageRatingFromRatings(approvedRatings);

  return {
    totalReviews: allReviews.length,
    approvedReviews,
    pendingReviews,
    rejectedReviews,
    averageRating,
    verifiedPurchaseReviews,
    reviewsToday,
    reviewsThisMonth,
  };
}

export async function listAdminReviews({
  page = 1,
  limit = 15,
  status = "all",
  rating = "all",
  verified = "all",
  search = "",
  sort = "newest",
}) {
  await connectDB();

  const query = {};
  if (
    status &&
    status !== "all" &&
    Object.values(REVIEW_STATUS).includes(status)
  ) {
    query.status = status;
  }

  const parsedRating = Number.parseInt(String(rating), 10);
  if (
    Number.isInteger(parsedRating) &&
    parsedRating >= 1 &&
    parsedRating <= 5
  ) {
    query.rating = parsedRating;
  }

  if (verified === "true") query.isVerifiedPurchase = true;
  if (verified === "false") query.isVerifiedPurchase = false;

  const trimmedSearch = typeof search === "string" ? search.trim() : "";
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    const [matchingUsers, matchingProducts] = await Promise.all([
      User.find({ $or: [{ name: regex }, { email: regex }] })
        .select("_id")
        .lean(),
      Product.find({ $or: [{ name: regex }, { SKU: regex }] })
        .select("_id")
        .lean(),
    ]);

    const userIds = matchingUsers.map((u) => u._id);
    const productIds = matchingProducts.map((p) => p._id);

    query.$or = [
      { title: regex },
      { description: regex },
      ...(userIds.length ? [{ user: { $in: userIds } }] : []),
      ...(productIds.length ? [{ product: { $in: productIds } }] : []),
    ];
  }

  let sortObj = { createdAt: -1 };
  switch (sort) {
    case "oldest":
      sortObj = { createdAt: 1 };
      break;
    case "highest":
      sortObj = { rating: -1, createdAt: -1 };
      break;
    case "lowest":
      sortObj = { rating: 1, createdAt: -1 };
      break;
    case "helpful":
      sortObj = { helpfulCount: -1, createdAt: -1 };
      break;
    default:
      sortObj = { createdAt: -1 };
  }

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 15));
  const [total, stats] = await Promise.all([
    Review.countDocuments(query),
    computeAdminReviewOverviewStats(),
  ]);

  const totalPages = Math.ceil(total / safeLimit) || 1;
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  const docs = await Review.find(query)
    .populate("user", "name email createdAt")
    .populate("product", "name slug SKU price images rating numReviews reviews")
    .populate(
      "order",
      "orderNumber orderStatus paymentStatus paymentMethod totalAmount currency createdAt",
    )
    .populate("moderatedBy", "name email")
    .sort(sortObj)
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();

  return {
    reviews: docs.map(serializeAdminReview),
    stats,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
    },
  };
}

export async function getAdminReviewById(reviewId) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw adminReviewError("Invalid review ID", 400);
  }
  await connectDB();

  const review = await Review.findById(reviewId)
    .populate("user", "name email createdAt")
    .populate("product", "name slug SKU price images rating numReviews reviews")
    .populate(
      "order",
      "orderNumber orderStatus paymentStatus paymentMethod totalAmount currency createdAt",
    )
    .populate("moderatedBy", "name email")
    .lean();

  if (!review) {
    throw adminReviewError("Review not found", 404);
  }

  return serializeAdminReview(review);
}

export async function moderateReviewAdmin({
  reviewId,
  status,
  rejectionReason = "",
  adminUser,
}) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw adminReviewError("Invalid review ID", 400);
  }
  await connectDB();

  let updatedDoc;
  let affectedProductSlug = null;

  await runWithOptionalTransaction(async (session) => {
    const query = Review.findById(reviewId);
    if (session) query.session(session);
    const review = await query;

    if (!review) {
      throw adminReviewError("Review not found", 404);
    }

    const previousStatus = review.status;
    review.status = status;

    if (status === REVIEW_STATUS.REJECTED) {
      review.rejectionReason = rejectionReason.trim();
      review.moderatedBy = adminUser.id;
      review.moderatedAt = new Date();
    } else if (status === REVIEW_STATUS.APPROVED) {
      review.rejectionReason = "";
      review.moderatedBy = adminUser.id;
      review.moderatedAt = new Date();
    } else {
      // Restored to pending
      review.rejectionReason = "";
      review.moderatedBy = null;
      review.moderatedAt = null;
    }

    await review.save(session ? { session } : undefined);

    if (
      previousStatus === REVIEW_STATUS.APPROVED ||
      status === REVIEW_STATUS.APPROVED
    ) {
      const recalc = await recalculateProductRating(review.product, session);
      affectedProductSlug = recalc.product?.slug || null;
    } else {
      const prod = await Product.findById(review.product).select("slug").lean();
      affectedProductSlug = prod?.slug || null;
    }

    updatedDoc = review;
  });

  const hydrated = await Review.findById(updatedDoc._id)
    .populate("user", "name email createdAt")
    .populate("product", "name slug SKU price images rating numReviews reviews")
    .populate(
      "order",
      "orderNumber orderStatus paymentStatus paymentMethod totalAmount currency createdAt",
    )
    .populate("moderatedBy", "name email")
    .lean();

  return {
    review: serializeAdminReview(hydrated),
    productId: updatedDoc.product.toString(),
    productSlug: affectedProductSlug,
  };
}

export async function deleteReviewAdmin(reviewId) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw adminReviewError("Invalid review ID", 400);
  }
  await connectDB();

  let imagesToDelete = [];
  let deletedInfo = null;

  await runWithOptionalTransaction(async (session) => {
    const query = Review.findById(reviewId);
    if (session) query.session(session);
    const review = await query;

    if (!review) {
      throw adminReviewError("Review not found", 404);
    }

    const wasApproved = review.status === REVIEW_STATUS.APPROVED;
    const productId = review.product;
    imagesToDelete = Array.isArray(review.images) ? [...review.images] : [];

    await Review.deleteOne(
      { _id: review._id },
      session ? { session } : undefined,
    );

    let productMeta = null;
    if (wasApproved) {
      const recalc = await recalculateProductRating(productId, session);
      productMeta = recalc.product;
    } else {
      productMeta = await Product.findById(productId).select("slug").lean();
    }

    deletedInfo = {
      productId: productId.toString(),
      productSlug: productMeta?.slug || null,
    };
  });

  await cleanupCloudinaryReviewImages(imagesToDelete);
  return deletedInfo;
}

export async function getAdminReviewAnalytics(days = 30) {
  await connectDB();

  const [reviews, products] = await Promise.all([
    Review.find({})
      .select("product rating status isVerifiedPurchase createdAt")
      .lean(),
    Product.find({})
      .select("name slug category images rating numReviews reviews")
      .lean(),
  ]);

  return computeReviewAnalyticsData({
    reviews,
    products,
    days,
  });
}
