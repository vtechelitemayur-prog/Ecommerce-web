import assert from "node:assert/strict";
import test from "node:test";
import {
  validateReviewInput,
  validateReviewModerationInput,
} from "../validators/reviews.js";
import {
  buildRatingDistribution,
  calculateAverageRatingFromRatings,
  computeReviewAnalyticsData,
  isOrderEligibleForVerifiedReview,
} from "../lib/reviews.js";
import {
  getAdminRoutePermission,
  userHasAdminPermission,
} from "../lib/admin-permissions.js";

test("review validator accepts valid review payloads with scoped Cloudinary images", () => {
  const err = validateReviewInput({
    rating: 5,
    title: "Exceptional linen quality",
    description: "Tailoring and fabric weight feel great in warm weather.",
    images: [
      {
        url: "https://res.cloudinary.com/demo/image/upload/v1/mayur-poshak/reviews/sample.jpg",
        publicId: "mayur-poshak/reviews/sample",
        alt: "Sample review photo",
      },
    ],
  });
  assert.equal(err, null);
});

test("review validator rejects invalid ratings, short copy, >5 images, and protected fields", () => {
  assert.ok(
    validateReviewInput({
      rating: 4.5,
      title: "Valid title",
      description: "Valid long enough description",
    }),
  );
  assert.ok(
    validateReviewInput({
      rating: 6,
      title: "Valid title",
      description: "Valid long enough description",
    }),
  );
  assert.ok(
    validateReviewInput({
      rating: 5,
      title: "Ok",
      description: "Valid long enough description",
    }),
  );
  assert.ok(
    validateReviewInput({
      rating: 5,
      title: "Valid title",
      description: "Too short",
    }),
  );
  assert.ok(
    validateReviewInput({
      rating: 5,
      title: "Valid title",
      description: "Valid long enough description",
      status: "approved",
    }),
  );
  assert.ok(
    validateReviewInput({
      rating: 5,
      title: "Valid title",
      description: "Valid long enough description",
      isVerifiedPurchase: true,
    }),
  );
  assert.ok(
    validateReviewInput({
      rating: 5,
      title: "Valid title",
      description: "Valid long enough description",
      images: Array.from({ length: 6 }, (_, idx) => ({
        url: `https://example.com/${idx}.jpg`,
        publicId: `mayur-poshak/reviews/img-${idx}`,
      })),
    }),
  );
  assert.ok(
    validateReviewInput({
      rating: 5,
      title: "Valid title",
      description: "Valid long enough description",
      images: [
        {
          url: "https://example.com/a.jpg",
          publicId: "mayur-poshak/products/hijacked",
        },
      ],
    }),
  );
});

test("moderation validator enforces rejection reasons and valid statuses", () => {
  assert.equal(validateReviewModerationInput({ status: "approved" }), null);
  assert.equal(validateReviewModerationInput({ status: "pending" }), null);
  assert.equal(
    validateReviewModerationInput({
      status: "rejected",
      rejectionReason: "Contains external promotional links.",
    }),
    null,
  );
  assert.ok(validateReviewModerationInput({ status: "rejected" }));
  assert.ok(validateReviewModerationInput({ status: "archived" }));
});

test("average rating and distribution calculations match approved review math", () => {
  const result = calculateAverageRatingFromRatings([5, 4, 5, 3]);
  assert.equal(result.averageRating, 4.25);
  assert.equal(result.numReviews, 4);

  const empty = calculateAverageRatingFromRatings([]);
  assert.equal(empty.averageRating, 0);
  assert.equal(empty.numReviews, 0);

  const dist = buildRatingDistribution([5, 4, 5, 3]);
  assert.deepEqual(
    dist.map((d) => [d.stars, d.count, d.percentage]),
    [
      [5, 2, 50],
      [4, 1, 25],
      [3, 1, 25],
      [2, 0, 0],
      [1, 0, 0],
    ],
  );
});

test("verified purchase eligibility enforces owner, product, delivered status, and payment rules", () => {
  const userId = "65f111111111111111111111";
  const productId = "65f222222222222222222222";
  const baseOrder = {
    user: userId,
    orderStatus: "delivered",
    paymentMethod: "stripe",
    paymentStatus: "paid",
    cancellation: { isCancelled: false },
    items: [{ product: productId, quantity: 1 }],
  };

  assert.equal(isOrderEligibleForVerifiedReview(baseOrder, userId, productId), true);
  assert.equal(
    isOrderEligibleForVerifiedReview(
      { ...baseOrder, paymentMethod: "cod", paymentStatus: "pending" },
      userId,
      productId,
    ),
    true,
  );
  assert.equal(
    isOrderEligibleForVerifiedReview(
      { ...baseOrder, paymentStatus: "pending" },
      userId,
      productId,
    ),
    false,
  );
  assert.equal(
    isOrderEligibleForVerifiedReview(
      { ...baseOrder, orderStatus: "shipped" },
      userId,
      productId,
    ),
    false,
  );
  assert.equal(
    isOrderEligibleForVerifiedReview(
      { ...baseOrder, cancellation: { isCancelled: true } },
      userId,
      productId,
    ),
    false,
  );
  assert.equal(
    isOrderEligibleForVerifiedReview(baseOrder, "65f999999999999999999999", productId),
    false,
  );
  assert.equal(
    isOrderEligibleForVerifiedReview(baseOrder, userId, "65f888888888888888888888"),
    false,
  );
});

test("review analytics separates all-time stats from range windows and handles empty datasets", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const analytics = computeReviewAnalyticsData({
    now,
    days: 7,
    products: [
      { _id: "p1", name: "Linen Jacket", slug: "linen-jacket", images: [] },
      { _id: "p2", name: "Cotton Tunic", slug: "cotton-tunic", images: [] },
    ],
    reviews: [
      {
        product: "p1",
        rating: 5,
        status: "approved",
        isVerifiedPurchase: true,
        createdAt: new Date("2026-12-06T10:00:00Z"),
      },
      {
        product: "p1",
        rating: 4,
        status: "approved",
        isVerifiedPurchase: false,
        createdAt: new Date("2026-11-15T10:00:00Z"),
      },
      {
        product: "p2",
        rating: 1,
        status: "rejected",
        isVerifiedPurchase: false,
        createdAt: new Date("2026-12-07T08:00:00Z"),
      },
      {
        product: "p2",
        rating: 3,
        status: "pending",
        isVerifiedPurchase: true,
        createdAt: new Date("2026-12-07T09:00:00Z"),
      },
    ],
  });

  assert.equal(analytics.allTime.totalReviews, 4);
  assert.equal(analytics.allTime.approvedCount, 2);
  assert.equal(analytics.allTime.pendingCount, 1);
  assert.equal(analytics.allTime.rejectedCount, 1);
  assert.equal(analytics.allTime.averageRating, 4.5);
  assert.equal(analytics.allTime.verifiedCount, 2);
  assert.equal(analytics.allTime.nonVerifiedCount, 2);

  assert.equal(analytics.range.days, 7);
  assert.equal(analytics.range.totalReviews, 3);
  assert.equal(analytics.range.dailyActivity.length, 7);
  assert.equal(analytics.leaderboards.mostReviewedProducts.length, 1);
  assert.equal(analytics.leaderboards.mostReviewedProducts[0].id, "p1");

  const emptyAnalytics = computeReviewAnalyticsData({
    now,
    days: 30,
    products: [],
    reviews: [],
  });
  assert.equal(emptyAnalytics.allTime.totalReviews, 0);
  assert.equal(emptyAnalytics.allTime.averageRating, 0);
  assert.equal(emptyAnalytics.range.dailyActivity.length, 30);
});

test("admin review routes and permissions enforce RBAC correctly", () => {
  assert.equal(getAdminRoutePermission("/admin/reviews"), "reviews.view");
  assert.equal(
    getAdminRoutePermission("/admin/reviews/analytics"),
    "reviews.view",
  );
  assert.equal(
    userHasAdminPermission(
      { role: "customer", permissions: ["reviews.view"] },
      "reviews.view",
    ),
    false,
  );
  assert.equal(
    userHasAdminPermission(
      { role: "admin", permissions: ["reviews.view", "reviews.moderate"] },
      "reviews.moderate",
    ),
    true,
  );
});
