import assert from "node:assert/strict";
import test from "node:test";
import Review from "../models/Review.js";
import {
  validateAdminReplyInput,
  validateReviewInput,
} from "../validators/reviews.js";
import {
  buildRatingDistribution,
  calculateAverageRatingFromRatings,
  computeReviewAnalyticsData,
  isOrderEligibleForVerifiedReview,
  serializeAdminReview,
  serializePublicReview,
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
      adminReply: { message: "Spoofed store reply" },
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

test("admin reply validator enforces reply content, edit/delete actions, and rejects invalid fields", () => {
  assert.equal(
    validateAdminReplyInput({
      action: "save",
      message: "Thank you for your feedback. We appreciate your purchase.",
    }),
    null,
  );
  assert.equal(
    validateAdminReplyInput({
      message: "Thank you for shopping with Mayur Poshak!",
    }),
    null,
  );
  assert.equal(validateAdminReplyInput({ action: "delete" }), null);
  assert.ok(validateAdminReplyInput({ action: "save", message: " " }));
  assert.ok(validateAdminReplyInput({ action: "save", message: "a" }));
  assert.ok(
    validateAdminReplyInput({
      action: "save",
      message: "x".repeat(1001),
    }),
  );
  assert.ok(
    validateAdminReplyInput({
      action: "approve",
      message: "Should reject unsupported moderation action",
    }),
  );
  assert.ok(
    validateAdminReplyInput({
      message: "Valid reply",
      rating: 5,
    }),
  );
});

test("average rating and distribution calculations match published review math including 1-star ratings", () => {
  const result = calculateAverageRatingFromRatings([5, 4, 5, 1]);
  assert.equal(result.averageRating, 3.75);
  assert.equal(result.numReviews, 4);

  const afterDeletion = calculateAverageRatingFromRatings([5, 4, 5]);
  assert.equal(afterDeletion.averageRating, 4.67);
  assert.equal(afterDeletion.numReviews, 3);

  const empty = calculateAverageRatingFromRatings([]);
  assert.equal(empty.averageRating, 0);
  assert.equal(empty.numReviews, 0);

  const dist = buildRatingDistribution([5, 4, 5, 1]);
  assert.deepEqual(
    dist.map((d) => [d.stars, d.count, d.percentage]),
    [
      [5, 2, 50],
      [4, 1, 25],
      [3, 0, 0],
      [2, 0, 0],
      [1, 1, 25],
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

test("multiple distinct products in one delivered order are independently eligible", () => {
  const userId = "65f111111111111111111111";
  const blazerId = "65f222222222222222222221";
  const shirtId = "65f222222222222222222222";
  const chinosId = "65f222222222222222222223";
  const unpurchasedId = "65f222222222222222222224";

  const multiOrder = {
    user: userId,
    orderStatus: "delivered",
    paymentMethod: "stripe",
    paymentStatus: "paid",
    cancellation: { isCancelled: false },
    items: [
      { product: blazerId, quantity: 2 },
      { product: shirtId, quantity: 1 },
      { product: chinosId, quantity: 1 },
    ],
  };

  assert.equal(isOrderEligibleForVerifiedReview(multiOrder, userId, blazerId), true);
  assert.equal(isOrderEligibleForVerifiedReview(multiOrder, userId, shirtId), true);
  assert.equal(isOrderEligibleForVerifiedReview(multiOrder, userId, chinosId), true);
  assert.equal(isOrderEligibleForVerifiedReview(multiOrder, userId, unpurchasedId), false);
});

test("review analytics separates all-time stats from range windows for published reviews and store replies", () => {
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
        status: "published",
        isVerifiedPurchase: true,
        adminReply: { message: "Thank you for your feedback!" },
        createdAt: new Date("2026-12-06T10:00:00Z"),
      },
      {
        product: "p1",
        rating: 4,
        status: "published",
        isVerifiedPurchase: true,
        createdAt: new Date("2026-11-15T10:00:00Z"),
      },
      {
        product: "p2",
        rating: 1,
        status: "published",
        isVerifiedPurchase: true,
        createdAt: new Date("2026-12-07T08:00:00Z"),
      },
    ],
  });

  assert.equal(analytics.allTime.totalReviews, 3);
  assert.equal(analytics.allTime.publishedCount, 3);
  assert.equal(analytics.allTime.repliedCount, 1);
  assert.equal(analytics.allTime.unrepliedCount, 2);
  assert.equal(analytics.allTime.averageRating, 3.33);
  assert.equal(analytics.allTime.verifiedCount, 3);

  assert.equal(analytics.range.days, 7);
  assert.equal(analytics.range.totalReviews, 2);
  assert.equal(analytics.range.repliedCount, 1);
  assert.equal(analytics.range.dailyActivity.length, 7);
  assert.equal(analytics.leaderboards.mostReviewedProducts.length, 2);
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

test("public and admin serializers expose store replies without leaking admin credentials publicly", () => {
  const doc = {
    _id: "65f333333333333333333333",
    product: "65f222222222222222222222",
    user: {
      _id: "65f111111111111111111111",
      name: "Aarav Sharma",
      email: "aarav@example.com",
    },
    rating: 4,
    title: "Great fabric",
    description: "Fits really well and feels breathable.",
    images: [],
    status: "published",
    isVerifiedPurchase: true,
    helpfulVotes: [],
    helpfulCount: 0,
    adminReply: {
      message: "Thank you for your feedback!",
      repliedBy: {
        _id: "65f444444444444444444444",
        name: "Store Manager",
        email: "admin@mayurposhak.com",
      },
      repliedAt: new Date("2026-12-07T09:00:00Z"),
      updatedAt: null,
    },
    createdAt: new Date("2026-12-06T09:00:00Z"),
    updatedAt: new Date("2026-12-06T09:00:00Z"),
  };

  const publicReview = serializePublicReview(doc);
  assert.equal(publicReview.customerName, "Aarav Sharma");
  assert.equal(publicReview.adminReply.message, "Thank you for your feedback!");
  assert.equal(publicReview.adminReply.repliedBy, undefined);

  const adminReview = serializeAdminReview(doc);
  assert.equal(adminReview.adminReply.repliedBy.name, "Store Manager");
  assert.equal(adminReview.adminReply.repliedBy.email, "admin@mayurposhak.com");
});

test("admin review routes and permissions enforce RBAC correctly", () => {
  assert.equal(getAdminRoutePermission("/admin/reviews"), "reviews.view");
  assert.equal(
    getAdminRoutePermission("/admin/reviews/analytics"),
    "reviews.view",
  );
  assert.equal(
    userHasAdminPermission(
      { role: "customer", permissions: ["reviews.view", "reviews.reply"] },
      "reviews.reply",
    ),
    false,
  );
  assert.equal(
    userHasAdminPermission(
      { role: "admin", permissions: ["reviews.view", "reviews.reply"] },
      "reviews.reply",
    ),
    true,
  );
  assert.equal(
    userHasAdminPermission(
      { role: "admin", permissions: ["reviews.view"] },
      "reviews.delete",
    ),
    false,
  );
});

test("Review schema enforces compound unique index on product+user and never on user alone", () => {
  const indexes = Review.schema.indexes();
  const hasCompoundUnique = indexes.some(
    ([fields, options]) =>
      fields.product === 1 && fields.user === 1 && options?.unique === true,
  );
  const hasUserUnique = indexes.some(
    ([fields, options]) =>
      fields.user === 1 && !fields.product && options?.unique === true,
  );

  assert.equal(hasCompoundUnique, true);
  assert.equal(hasUserUnique, false);
});
