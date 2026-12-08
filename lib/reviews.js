import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "../models/Order.js";
import {
  PUBLISHED_REVIEW_STATUSES,
  REVIEW_STATUS,
} from "../models/Review.js";

function toDayKey(dateInput) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Pure rating summary helper for a list of numeric ratings.
 */
export function calculateAverageRatingFromRatings(ratings = []) {
  const valid = ratings
    .map((val) => Number(val))
    .filter((val) => Number.isFinite(val) && val >= 1 && val <= 5);
  const numReviews = valid.length;
  if (numReviews === 0) {
    return { averageRating: 0, numReviews: 0 };
  }
  const sum = valid.reduce((acc, value) => acc + value, 0);
  const averageRating = Math.round((sum / numReviews) * 100) / 100;
  return { averageRating, numReviews };
}

/**
 * Pure 5-to-1 star distribution calculator (no aggregation pipelines).
 */
export function buildRatingDistribution(ratings = []) {
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let total = 0;

  for (const raw of ratings) {
    const star = Math.round(Number(raw));
    if (star >= 1 && star <= 5) {
      counts[star] += 1;
      total += 1;
    }
  }

  return [5, 4, 3, 2, 1].map((stars) => {
    const count = counts[stars];
    const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
    return { stars, count, percentage };
  });
}

/**
 * Pure verified purchase eligibility check aligned with Order & Payment models.
 */
export function isOrderEligibleForVerifiedReview(order, userId, productId) {
  if (!order || !userId || !productId) return false;

  const orderUserId = order.user?._id
    ? order.user._id.toString()
    : order.user?.toString();
  if (!orderUserId || orderUserId !== userId.toString()) return false;

  if (order.orderStatus !== ORDER_STATUS.DELIVERED) return false;
  if (order.cancellation?.isCancelled === true) return false;

  const items = Array.isArray(order.items) ? order.items : [];
  const hasProduct = items.some((item) => {
    const itemProdId = item.product?._id
      ? item.product._id.toString()
      : item.product?.toString();
    return itemProdId === productId.toString();
  });
  if (!hasProduct) return false;

  if (order.paymentMethod === PAYMENT_METHOD.STRIPE) {
    return order.paymentStatus === PAYMENT_STATUS.PAID;
  }

  if (order.paymentMethod === PAYMENT_METHOD.COD) {
    return (
      order.paymentStatus === PAYMENT_STATUS.PAID ||
      order.paymentStatus === PAYMENT_STATUS.PENDING
    );
  }

  return false;
}

export function serializePublicAdminReply(adminReply) {
  const message =
    typeof adminReply?.message === "string" ? adminReply.message.trim() : "";
  if (!message) return null;
  return {
    message,
    repliedAt:
      adminReply.repliedAt instanceof Date
        ? adminReply.repliedAt.toISOString()
        : adminReply.repliedAt || null,
    updatedAt:
      adminReply.updatedAt instanceof Date
        ? adminReply.updatedAt.toISOString()
        : adminReply.updatedAt || null,
  };
}

export function serializePublicReview(review, currentUserId = null) {
  const authorId = review.user?._id
    ? review.user._id.toString()
    : review.user?.toString() || null;
  const voteIds = Array.isArray(review.helpfulVotes)
    ? review.helpfulVotes.map((id) => id.toString())
    : [];
  const viewerId = currentUserId ? currentUserId.toString() : null;

  return {
    id: review._id.toString(),
    _id: review._id.toString(),
    productId: review.product?._id
      ? review.product._id.toString()
      : review.product?.toString() || null,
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
    status:
      review.status === "approved"
        ? REVIEW_STATUS.PUBLISHED
        : review.status || REVIEW_STATUS.PUBLISHED,
    isVerifiedPurchase: Boolean(review.isVerifiedPurchase),
    helpfulCount: Number(review.helpfulCount ?? voteIds.length) || 0,
    hasVotedByMe: viewerId ? voteIds.includes(viewerId) : false,
    isOwner: viewerId ? authorId === viewerId : false,
    customerName: review.user?.name || "Verified Customer",
    adminReply: serializePublicAdminReply(review.adminReply),
    createdAt:
      review.createdAt instanceof Date
        ? review.createdAt.toISOString()
        : review.createdAt,
    updatedAt:
      review.updatedAt instanceof Date
        ? review.updatedAt.toISOString()
        : review.updatedAt,
  };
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

  const replier =
    review.adminReply?.repliedBy &&
    typeof review.adminReply.repliedBy === "object"
      ? {
          id: review.adminReply.repliedBy._id?.toString() || null,
          name: review.adminReply.repliedBy.name || "",
          email: review.adminReply.repliedBy.email || "",
        }
      : null;

  const replyMessage =
    typeof review.adminReply?.message === "string"
      ? review.adminReply.message.trim()
      : "";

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
    status:
      review.status === "approved"
        ? REVIEW_STATUS.PUBLISHED
        : review.status || REVIEW_STATUS.PUBLISHED,
    isVerifiedPurchase: Boolean(review.isVerifiedPurchase),
    helpfulCount: Number(review.helpfulCount) || 0,
    adminReply: replyMessage
      ? {
          message: replyMessage,
          repliedBy: replier,
          repliedAt:
            review.adminReply.repliedAt instanceof Date
              ? review.adminReply.repliedAt.toISOString()
              : review.adminReply.repliedAt || null,
          updatedAt:
            review.adminReply.updatedAt instanceof Date
              ? review.adminReply.updatedAt.toISOString()
              : review.adminReply.updatedAt || null,
        }
      : null,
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
 * Pure analytics builder using JS calculations on lean review/product arrays.
 * Clearly separates all-time figures from 7 / 30 / 90-day range analytics.
 */
export function computeReviewAnalyticsData({
  reviews = [],
  products = [],
  days = 30,
  now = new Date(),
}) {
  const allowedRanges = [7, 30, 90];
  const safeDays = allowedRanges.includes(Number(days)) ? Number(days) : 30;

  const endUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
  );
  const startUtc = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - (safeDays - 1),
    ),
  );

  const dailyMap = new Map();
  for (let i = 0; i < safeDays; i += 1) {
    const d = new Date(
      Date.UTC(
        startUtc.getUTCFullYear(),
        startUtc.getUTCMonth(),
        startUtc.getUTCDate() + i,
      ),
    );
    const key = toDayKey(d);
    dailyMap.set(key, {
      date: key,
      total: 0,
      replied: 0,
    });
  }

  let publishedCount = 0;
  let repliedCount = 0;
  let verifiedCount = 0;
  let nonVerifiedCount = 0;
  const publishedRatings = [];

  let rangeTotalReviews = 0;
  let rangeVerifiedCount = 0;
  let rangeNonVerifiedCount = 0;
  let rangeRepliedCount = 0;
  const rangePublishedRatings = [];

  const productReviewBuckets = new Map();

  for (const review of reviews) {
    if (!PUBLISHED_REVIEW_STATUSES.includes(review.status)) {
      continue;
    }

    const rating = Number(review.rating) || 0;
    const isVerified = Boolean(review.isVerifiedPurchase);
    const hasReply = Boolean(
      typeof review.adminReply?.message === "string" &&
        review.adminReply.message.trim().length > 0,
    );

    publishedCount += 1;
    publishedRatings.push(rating);
    if (hasReply) repliedCount += 1;

    const pid = review.product?._id
      ? review.product._id.toString()
      : review.product?.toString();
    if (pid) {
      const list = productReviewBuckets.get(pid) || [];
      list.push(rating);
      productReviewBuckets.set(pid, list);
    }

    if (isVerified) verifiedCount += 1;
    else nonVerifiedCount += 1;

    const createdAt = review.createdAt ? new Date(review.createdAt) : null;
    if (
      createdAt &&
      !Number.isNaN(createdAt.getTime()) &&
      createdAt >= startUtc &&
      createdAt <= endUtc
    ) {
      rangeTotalReviews += 1;
      rangePublishedRatings.push(rating);
      if (isVerified) rangeVerifiedCount += 1;
      else rangeNonVerifiedCount += 1;
      if (hasReply) rangeRepliedCount += 1;

      const dayKey = toDayKey(createdAt);
      const bucket = dailyMap.get(dayKey);
      if (bucket) {
        bucket.total += 1;
        if (hasReply) bucket.replied += 1;
      }
    }
  }

  const allTimeAvg = calculateAverageRatingFromRatings(publishedRatings);
  const rangeAvg = calculateAverageRatingFromRatings(rangePublishedRatings);
  const ratingDistribution = buildRatingDistribution(publishedRatings);

  const productMap = new Map(
    products.map((p) => [
      p._id.toString(),
      {
        id: p._id.toString(),
        name: p.name,
        slug: p.slug,
        category: p.category || "",
        image:
          p.images?.[0]?.url ||
          (typeof p.images?.[0] === "string" ? p.images[0] : ""),
      },
    ]),
  );

  const reviewedProducts = [];
  for (const [productId, ratings] of productReviewBuckets.entries()) {
    const productInfo = productMap.get(productId);
    if (!productInfo) continue;
    const summary = calculateAverageRatingFromRatings(ratings);
    reviewedProducts.push({
      ...productInfo,
      averageRating: summary.averageRating,
      reviewCount: summary.numReviews,
    });
  }

  const mostReviewedProducts = [...reviewedProducts]
    .sort((a, b) => b.reviewCount - a.reviewCount || b.averageRating - a.averageRating)
    .slice(0, 5);

  const highestRatedProducts = [...reviewedProducts]
    .sort((a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount)
    .slice(0, 5);

  const lowestRatedProducts = [...reviewedProducts]
    .sort((a, b) => a.averageRating - b.averageRating || b.reviewCount - a.reviewCount)
    .slice(0, 5);

  return {
    allTime: {
      totalReviews: publishedCount,
      publishedCount,
      averageRating: allTimeAvg.averageRating,
      repliedCount,
      unrepliedCount: Math.max(0, publishedCount - repliedCount),
      verifiedCount,
      nonVerifiedCount,
      ratingDistribution,
    },
    range: {
      days: safeDays,
      totalReviews: rangeTotalReviews,
      averageRating: rangeAvg.averageRating,
      repliedCount: rangeRepliedCount,
      verifiedCount: rangeVerifiedCount,
      nonVerifiedCount: rangeNonVerifiedCount,
      dailyActivity: Array.from(dailyMap.values()),
    },
    leaderboards: {
      mostReviewedProducts,
      highestRatedProducts,
      lowestRatedProducts,
    },
  };
}
