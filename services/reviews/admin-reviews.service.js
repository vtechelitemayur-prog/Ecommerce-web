import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Review, {
  PUBLISHED_REVIEW_STATUSES,
  REVIEW_STATUS,
} from "@/models/Review";
import Product from "@/models/Product";
import Order from "@/models/Order";
import User from "@/models/User";
import {
  calculateAverageRatingFromRatings,
  computeReviewAnalyticsData,
  serializeAdminReview,
} from "@/lib/reviews";
import {
  cleanupCloudinaryReviewImages,
  recalculateProductRating,
  runWithOptionalTransaction,
} from "./reviews.service";

export { computeReviewAnalyticsData, serializeAdminReview };

function adminReviewError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Computes all-time published review overview statistics using simple queries & JS.
 */
export async function computeAdminReviewOverviewStats() {
  const allReviews = await Review.find({
    status: { $in: PUBLISHED_REVIEW_STATUSES },
  })
    .select("rating status isVerifiedPurchase adminReply.message createdAt")
    .lean();

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const startOfMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );

  let repliedReviews = 0;
  let verifiedPurchaseReviews = 0;
  let reviewsToday = 0;
  let reviewsThisMonth = 0;
  const publishedRatings = [];

  for (const review of allReviews) {
    publishedRatings.push(review.rating);

    if (
      typeof review.adminReply?.message === "string" &&
      review.adminReply.message.trim().length > 0
    ) {
      repliedReviews += 1;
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

  const { averageRating } = calculateAverageRatingFromRatings(publishedRatings);
  const totalReviews = allReviews.length;

  return {
    totalReviews,
    repliedReviews,
    unrepliedReviews: Math.max(0, totalReviews - repliedReviews),
    averageRating,
    verifiedPurchaseReviews,
    reviewsToday,
    reviewsThisMonth,
  };
}

export async function listAdminReviews({
  page = 1,
  limit = 15,
  replyStatus = "all",
  rating = "all",
  verified = "all",
  search = "",
  sort = "newest",
}) {
  await connectDB();

  const andClauses = [{ status: { $in: PUBLISHED_REVIEW_STATUSES } }];

  const parsedRating = Number.parseInt(String(rating), 10);
  if (
    Number.isInteger(parsedRating) &&
    parsedRating >= 1 &&
    parsedRating <= 5
  ) {
    andClauses.push({ rating: parsedRating });
  }

  if (verified === "true") andClauses.push({ isVerifiedPurchase: true });
  if (verified === "false") andClauses.push({ isVerifiedPurchase: false });

  if (replyStatus === "replied") {
    andClauses.push({ "adminReply.message": { $exists: true, $nin: ["", null] } });
  } else if (replyStatus === "unreplied") {
    andClauses.push({
      $or: [
        { adminReply: { $exists: false } },
        { "adminReply.message": { $in: ["", null] } },
      ],
    });
  }

  const trimmedSearch = typeof search === "string" ? search.trim() : "";
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    const [matchingUsers, matchingProducts, matchingOrders] = await Promise.all([
      User.find({ $or: [{ name: regex }, { email: regex }] })
        .select("_id")
        .lean(),
      Product.find({ $or: [{ name: regex }, { SKU: regex }] })
        .select("_id")
        .lean(),
      Order.find({ orderNumber: regex })
        .select("_id")
        .lean(),
    ]);

    const userIds = matchingUsers.map((u) => u._id);
    const productIds = matchingProducts.map((p) => p._id);
    const orderIds = matchingOrders.map((o) => o._id);

    andClauses.push({
      $or: [
        { title: regex },
        { description: regex },
        ...(userIds.length ? [{ user: { $in: userIds } }] : []),
        ...(productIds.length ? [{ product: { $in: productIds } }] : []),
        ...(orderIds.length ? [{ order: { $in: orderIds } }] : []),
      ],
    });
  }

  const query = andClauses.length === 1 ? andClauses[0] : { $and: andClauses };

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
    .populate("adminReply.repliedBy", "name email")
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
    .populate("adminReply.repliedBy", "name email")
    .lean();

  if (!review) {
    throw adminReviewError("Review not found", 404);
  }

  return serializeAdminReview(review);
}

export async function saveAdminReviewReply({ reviewId, message, adminUser }) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw adminReviewError("Invalid review ID", 400);
  }
  await connectDB();

  const review = await Review.findById(reviewId);
  if (!review) {
    throw adminReviewError("Review not found", 404);
  }

  const now = new Date();
  const hasExistingReply = Boolean(
    review.adminReply &&
      typeof review.adminReply.message === "string" &&
      review.adminReply.message.trim(),
  );

  review.adminReply = {
    message: message.trim(),
    repliedBy: adminUser.id,
    repliedAt: hasExistingReply && review.adminReply.repliedAt ? review.adminReply.repliedAt : now,
    updatedAt: hasExistingReply ? now : null,
  };
  if (review.status === "approved") {
    review.status = REVIEW_STATUS.PUBLISHED;
  }

  await review.save();

  const [hydrated, productDoc] = await Promise.all([
    Review.findById(review._id)
      .populate("user", "name email createdAt")
      .populate("product", "name slug SKU price images rating numReviews reviews")
      .populate(
        "order",
        "orderNumber orderStatus paymentStatus paymentMethod totalAmount currency createdAt",
      )
      .populate("adminReply.repliedBy", "name email")
      .lean(),
    Product.findById(review.product).select("slug").lean(),
  ]);

  return {
    review: serializeAdminReview(hydrated),
    productId: review.product.toString(),
    productSlug: productDoc?.slug || null,
  };
}

export async function deleteAdminReviewReply({ reviewId }) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw adminReviewError("Invalid review ID", 400);
  }
  await connectDB();

  const review = await Review.findById(reviewId);
  if (!review) {
    throw adminReviewError("Review not found", 404);
  }

  review.adminReply = {
    message: "",
    repliedBy: null,
    repliedAt: null,
    updatedAt: null,
  };
  if (review.status === "approved") {
    review.status = REVIEW_STATUS.PUBLISHED;
  }

  await review.save();

  const [hydrated, productDoc] = await Promise.all([
    Review.findById(review._id)
      .populate("user", "name email createdAt")
      .populate("product", "name slug SKU price images rating numReviews reviews")
      .populate(
        "order",
        "orderNumber orderStatus paymentStatus paymentMethod totalAmount currency createdAt",
      )
      .populate("adminReply.repliedBy", "name email")
      .lean(),
    Product.findById(review.product).select("slug").lean(),
  ]);

  return {
    review: serializeAdminReview(hydrated),
    productId: review.product.toString(),
    productSlug: productDoc?.slug || null,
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

    const isPublished = PUBLISHED_REVIEW_STATUSES.includes(review.status);
    const productId = review.product;
    imagesToDelete = Array.isArray(review.images) ? [...review.images] : [];

    await Review.deleteOne(
      { _id: review._id },
      session ? { session } : undefined,
    );

    let productMeta = null;
    if (isPublished) {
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
      .select("product rating status isVerifiedPurchase adminReply.message createdAt")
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
