import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "../models/Order.js";
import { REVIEW_STATUS } from "../models/Review.js";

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
      approved: 0,
      pending: 0,
      rejected: 0,
    });
  }

  let approvedCount = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let verifiedCount = 0;
  let nonVerifiedCount = 0;
  const approvedRatings = [];

  let rangeTotalReviews = 0;
  let rangeVerifiedCount = 0;
  let rangeNonVerifiedCount = 0;
  let rangeApprovedCount = 0;
  let rangePendingCount = 0;
  let rangeRejectedCount = 0;
  const rangeApprovedRatings = [];

  const productReviewBuckets = new Map();

  for (const review of reviews) {
    const status = review.status;
    const rating = Number(review.rating) || 0;
    const isVerified = Boolean(review.isVerifiedPurchase);

    if (status === REVIEW_STATUS.APPROVED) {
      approvedCount += 1;
      approvedRatings.push(rating);

      const pid = review.product?._id
        ? review.product._id.toString()
        : review.product?.toString();
      if (pid) {
        const list = productReviewBuckets.get(pid) || [];
        list.push(rating);
        productReviewBuckets.set(pid, list);
      }
    } else if (status === REVIEW_STATUS.PENDING) {
      pendingCount += 1;
    } else if (status === REVIEW_STATUS.REJECTED) {
      rejectedCount += 1;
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
      if (isVerified) rangeVerifiedCount += 1;
      else rangeNonVerifiedCount += 1;

      if (status === REVIEW_STATUS.APPROVED) {
        rangeApprovedCount += 1;
        rangeApprovedRatings.push(rating);
      } else if (status === REVIEW_STATUS.PENDING) {
        rangePendingCount += 1;
      } else if (status === REVIEW_STATUS.REJECTED) {
        rangeRejectedCount += 1;
      }

      const dayKey = toDayKey(createdAt);
      const bucket = dailyMap.get(dayKey);
      if (bucket) {
        bucket.total += 1;
        if (status === REVIEW_STATUS.APPROVED) bucket.approved += 1;
        else if (status === REVIEW_STATUS.PENDING) bucket.pending += 1;
        else if (status === REVIEW_STATUS.REJECTED) bucket.rejected += 1;
      }
    }
  }

  const allTimeAvg = calculateAverageRatingFromRatings(approvedRatings);
  const rangeAvg = calculateAverageRatingFromRatings(rangeApprovedRatings);
  const ratingDistribution = buildRatingDistribution(approvedRatings);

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
      totalReviews: reviews.length,
      averageRating: allTimeAvg.averageRating,
      approvedCount,
      pendingCount,
      rejectedCount,
      verifiedCount,
      nonVerifiedCount,
      ratingDistribution,
    },
    range: {
      days: safeDays,
      totalReviews: rangeTotalReviews,
      averageRating: rangeAvg.averageRating,
      approvedCount: rangeApprovedCount,
      pendingCount: rangePendingCount,
      rejectedCount: rangeRejectedCount,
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
