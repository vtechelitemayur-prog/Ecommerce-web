import mongoose from "mongoose";
import connectDB from "@/lib/db";
import { deleteFromCloudinary } from "@/lib/cloudinary";
import Product from "@/models/Product";
import Order, { ORDER_STATUS } from "@/models/Order";
import Review, {
  PUBLISHED_REVIEW_STATUSES,
  REVIEW_STATUS,
} from "@/models/Review";
import { REVIEW_IMAGE_FOLDER } from "@/validators/reviews";
import {
  buildRatingDistribution,
  calculateAverageRatingFromRatings,
  isOrderEligibleForVerifiedReview,
  serializePublicAdminReply,
  serializePublicReview,
} from "@/lib/reviews";

export {
  buildRatingDistribution,
  calculateAverageRatingFromRatings,
  isOrderEligibleForVerifiedReview,
  serializePublicAdminReply,
  serializePublicReview,
};

function serviceError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Runs multi-document review + product updates inside a MongoDB transaction
 * when running on a replica set / Atlas, falling back cleanly if standalone.
 */
export async function runWithOptionalTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (error) {
      const msg = String(error?.message || "");
      const isStandaloneTxUnsupported =
        error?.code === 20 ||
        error?.codeName === "IllegalOperation" ||
        msg.includes("Transaction numbers are only allowed on a replica set");
      if (!isStandaloneTxUnsupported) {
        throw error;
      }
      return await work(null);
    }
  } finally {
    await session.endSession();
  }
}

export async function cleanupCloudinaryReviewImages(images = []) {
  if (!Array.isArray(images) || images.length === 0) return;
  const targets = images
    .map((img) => (typeof img === "string" ? img : img?.publicId))
    .filter(
      (publicId) =>
        typeof publicId === "string" &&
        publicId.startsWith(`${REVIEW_IMAGE_FOLDER}/`),
    );

  if (targets.length === 0) return;
  await Promise.allSettled(targets.map((pid) => deleteFromCloudinary(pid)));
}

export function normalizeReviewImagesInput(images = []) {
  if (!Array.isArray(images)) return [];
  return images.map((img) => ({
    url: img.url.trim(),
    publicId: img.publicId.trim(),
    alt: typeof img.alt === "string" ? img.alt.trim().slice(0, 160) : "",
  }));
}

/**
 * Recalculates and persists a product's rating, numReviews, and reviews fields
 * strictly from published reviews in MongoDB (no aggregation pipelines).
 */
export async function recalculateProductRating(productId, session = null) {
  const query = Review.find({
    product: productId,
    status: { $in: PUBLISHED_REVIEW_STATUSES },
  }).select("rating");
  if (session) query.session(session);

  const publishedReviews = await query.lean();
  const { averageRating, numReviews } = calculateAverageRatingFromRatings(
    publishedReviews.map((review) => review.rating),
  );

  const updatedProduct = await Product.findByIdAndUpdate(
    productId,
    {
      $set: {
        rating: averageRating,
        numReviews,
        reviews: numReviews,
      },
    },
    { ...(session ? { session } : {}), new: true },
  )
    .select("slug rating numReviews reviews")
    .lean();

  return { averageRating, numReviews, product: updatedProduct };
}

export async function resolveProductByIdentifier(identifier) {
  if (!identifier) return null;
  await connectDB();
  const isObjectId = mongoose.Types.ObjectId.isValid(identifier);
  return Product.findOne(
    isObjectId
      ? { $or: [{ _id: identifier }, { slug: identifier }] }
      : { slug: identifier },
  ).lean();
}

/**
 * Queries real Order history on the backend to determine whether the customer
 * has a delivered, eligible purchase of this product.
 */
export async function findEligibleVerifiedOrderForReview(userId, productId) {
  if (
    !mongoose.Types.ObjectId.isValid(userId) ||
    !mongoose.Types.ObjectId.isValid(productId)
  ) {
    return null;
  }

  const candidateOrders = await Order.find({
    user: userId,
    "items.product": productId,
    orderStatus: ORDER_STATUS.DELIVERED,
    "cancellation.isCancelled": { $ne: true },
  })
    .select(
      "user items paymentMethod paymentStatus orderStatus cancellation createdAt",
    )
    .sort({ createdAt: -1 })
    .lean();

  return (
    candidateOrders.find((order) =>
      isOrderEligibleForVerifiedReview(order, userId, productId),
    ) || null
  );
}

export async function getProductPublicReviews({
  productIdentifier,
  page = 1,
  limit = 8,
  sort = "newest",
  rating = null,
  currentUserId = null,
}) {
  await connectDB();
  const product = await resolveProductByIdentifier(productIdentifier);

  if (!product || product.status !== "active") {
    return {
      productFound: false,
      reviews: [],
      summary: {
        averageRating: Number(product?.rating) || 0,
        totalReviews: 0,
        distribution: buildRatingDistribution([]),
      },
      pagination: {
        page: 1,
        limit,
        total: 0,
        totalPages: 1,
        hasMore: false,
      },
      viewer: {
        isVerifiedPurchaser: false,
        canReview: false,
        myReview: null,
      },
    };
  }

  const allPublishedRatingsDocs = await Review.find({
    product: product._id,
    status: { $in: PUBLISHED_REVIEW_STATUSES },
  })
    .select("rating")
    .lean();

  const allPublishedRatings = allPublishedRatingsDocs.map((doc) => doc.rating);
  const { averageRating, numReviews } =
    calculateAverageRatingFromRatings(allPublishedRatings);
  const distribution = buildRatingDistribution(allPublishedRatings);

  const listQuery = {
    product: product._id,
    status: { $in: PUBLISHED_REVIEW_STATUSES },
  };
  if (rating && Number.isInteger(rating) && rating >= 1 && rating <= 5) {
    listQuery.rating = rating;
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

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 8));
  const totalFiltered = await Review.countDocuments(listQuery);
  const totalPages = Math.ceil(totalFiltered / safeLimit) || 1;
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const skip = (safePage - 1) * safeLimit;

  const docs = await Review.find(listQuery)
    .populate("user", "name")
    .sort(sortObj)
    .skip(skip)
    .limit(safeLimit)
    .lean();

  let myReview = null;
  let isVerifiedPurchaser = false;

  if (currentUserId && mongoose.Types.ObjectId.isValid(currentUserId)) {
    const [existingOwnReview, eligibleOrder] = await Promise.all([
      Review.findOne({ product: product._id, user: currentUserId })
        .populate("user", "name")
        .lean(),
      findEligibleVerifiedOrderForReview(currentUserId, product._id),
    ]);

    if (existingOwnReview) {
      myReview = serializePublicReview(existingOwnReview, currentUserId);
    }
    isVerifiedPurchaser = Boolean(eligibleOrder);
  }

  return {
    productFound: true,
    reviews: docs.map((doc) => serializePublicReview(doc, currentUserId)),
    summary: {
      averageRating,
      totalReviews: numReviews,
      distribution,
    },
    pagination: {
      page: safePage,
      limit: safeLimit,
      total: totalFiltered,
      totalPages,
      hasMore: safePage < totalPages,
    },
    viewer: {
      isVerifiedPurchaser,
      canReview: isVerifiedPurchaser && !myReview,
      myReview,
    },
  };
}

export async function createCustomerReview({
  userId,
  productIdentifier,
  payload,
}) {
  await connectDB();

  const product = await resolveProductByIdentifier(productIdentifier);
  if (!product || product.status !== "active") {
    throw serviceError("Product not found", 404);
  }

  const eligibleOrder = await findEligibleVerifiedOrderForReview(
    userId,
    product._id,
  );
  if (!eligibleOrder) {
    throw serviceError(
      "You can only review products from a delivered order.",
      403,
    );
  }

  const existing = await Review.findOne({
    product: product._id,
    user: userId,
  }).lean();
  if (existing) {
    throw serviceError(
      "You have already reviewed this product. You can edit your existing review instead.",
      409,
    );
  }

  const normalizedImages = normalizeReviewImagesInput(payload.images || []);

  let createdReview;
  try {
    createdReview = await runWithOptionalTransaction(async (session) => {
      const [inserted] = await Review.create(
        [
          {
            product: product._id,
            user: userId,
            order: eligibleOrder._id,
            rating: Number(payload.rating),
            title: payload.title.trim(),
            description: payload.description.trim(),
            images: normalizedImages,
            status: REVIEW_STATUS.PUBLISHED,
            isVerifiedPurchase: true,
          },
        ],
        session ? { session } : undefined,
      );

      await recalculateProductRating(product._id, session);
      return inserted;
    });
  } catch (error) {
    await cleanupCloudinaryReviewImages(normalizedImages);
    if (error?.code === 11000) {
      throw serviceError(
        "You have already reviewed this product. You can edit your existing review instead.",
        409,
      );
    }
    throw error;
  }

  const populated = await Review.findById(createdReview._id)
    .populate("user", "name")
    .lean();

  return {
    review: serializePublicReview(populated, userId),
    productId: product._id.toString(),
    productSlug: product.slug || null,
  };
}

export async function getCustomerReviews({
  userId,
  page = 1,
  limit = 10,
}) {
  await connectDB();
  const query = {
    user: userId,
    status: { $in: [...PUBLISHED_REVIEW_STATUSES, "pending"] },
  };

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  const total = await Review.countDocuments(query);
  const totalPages = Math.ceil(total / safeLimit) || 1;
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  const docs = await Review.find(query)
    .populate(
      "product",
      "name slug images price status rating numReviews reviews",
    )
    .sort({ createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();

  const reviews = docs.map((doc) => ({
    id: doc._id.toString(),
    _id: doc._id.toString(),
    rating: Number(doc.rating) || 0,
    title: doc.title,
    description: doc.description,
    images: Array.isArray(doc.images)
      ? doc.images.map((img) => ({
          url: img.url,
          publicId: img.publicId,
          alt: img.alt || "",
        }))
      : [],
    status:
      doc.status === "approved"
        ? REVIEW_STATUS.PUBLISHED
        : doc.status || REVIEW_STATUS.PUBLISHED,
    isVerifiedPurchase: Boolean(doc.isVerifiedPurchase),
    helpfulCount: Number(doc.helpfulCount) || 0,
    adminReply: serializePublicAdminReply(doc.adminReply),
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : doc.createdAt,
    updatedAt:
      doc.updatedAt instanceof Date
        ? doc.updatedAt.toISOString()
        : doc.updatedAt,
    product: doc.product
      ? {
          id: doc.product._id.toString(),
          name: doc.product.name,
          slug: doc.product.slug,
          price: Number(doc.product.price) || 0,
          image:
            doc.product.images?.[0]?.url ||
            (typeof doc.product.images?.[0] === "string"
              ? doc.product.images[0]
              : ""),
          status: doc.product.status,
        }
      : null,
  }));

  return {
    reviews,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasMore: safePage < totalPages,
    },
  };
}

export async function updateCustomerReview({ reviewId, userId, payload }) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw serviceError("Invalid review ID", 400);
  }
  await connectDB();

  let removedImages = [];
  let savedReview;

  try {
    savedReview = await runWithOptionalTransaction(async (session) => {
      const reviewQuery = Review.findById(reviewId);
      if (session) reviewQuery.session(session);
      const review = await reviewQuery;

      if (!review) {
        throw serviceError("Review not found", 404);
      }
      if (review.user.toString() !== userId.toString()) {
        throw serviceError("You are not authorized to edit this review", 403);
      }

      const previousImages = Array.isArray(review.images)
        ? review.images.map((img) => ({
            url: img.url,
            publicId: img.publicId,
            alt: img.alt,
          }))
        : [];

      if (Object.hasOwn(payload, "rating")) {
        review.rating = Number(payload.rating);
      }
      if (Object.hasOwn(payload, "title")) {
        review.title = payload.title.trim();
      }
      if (Object.hasOwn(payload, "description")) {
        review.description = payload.description.trim();
      }
      if (Object.hasOwn(payload, "images")) {
        const nextImages = normalizeReviewImagesInput(payload.images);
        const nextIds = new Set(nextImages.map((img) => img.publicId));
        removedImages = previousImages.filter(
          (img) => !nextIds.has(img.publicId),
        );
        review.images = nextImages;
      }

      // Re-verify order eligibility if not yet verified
      if (!review.isVerifiedPurchase) {
        const eligibleOrder = await findEligibleVerifiedOrderForReview(
          userId,
          review.product,
        );
        if (eligibleOrder) {
          review.isVerifiedPurchase = true;
          review.order = eligibleOrder._id;
        }
      }

      // Keep review published on customer edits and preserve existing adminReply
      review.status = REVIEW_STATUS.PUBLISHED;

      await review.save(session ? { session } : undefined);
      await recalculateProductRating(review.product, session);

      return review;
    });
  } catch (error) {
    // If customer added new images that failed to save, do not delete existing ones
    if (Object.hasOwn(payload, "images")) {
      const existingCheck = await Review.findById(reviewId)
        .select("images")
        .lean();
      const persistedIds = new Set(
        (existingCheck?.images || []).map((i) => i.publicId),
      );
      const newlyUploadedUnsaved = normalizeReviewImagesInput(
        payload.images,
      ).filter((img) => !persistedIds.has(img.publicId));
      await cleanupCloudinaryReviewImages(newlyUploadedUnsaved);
    }
    throw error;
  }

  await cleanupCloudinaryReviewImages(removedImages);

  const populated = await Review.findById(savedReview._id)
    .populate("user", "name")
    .populate("product", "slug")
    .lean();

  return {
    review: serializePublicReview(populated, userId),
    productSlug: populated?.product?.slug || null,
    productId: savedReview.product.toString(),
  };
}

export async function deleteCustomerReview({ reviewId, userId }) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw serviceError("Invalid review ID", 400);
  }
  await connectDB();

  let imagesToDelete = [];
  let deletedInfo = null;

  await runWithOptionalTransaction(async (session) => {
    const reviewQuery = Review.findById(reviewId);
    if (session) reviewQuery.session(session);
    const review = await reviewQuery;

    if (!review) {
      throw serviceError("Review not found", 404);
    }
    if (review.user.toString() !== userId.toString()) {
      throw serviceError("You are not authorized to delete this review", 403);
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

export async function toggleHelpfulVote({ reviewId, userId }) {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw serviceError("Invalid review ID", 400);
  }
  await connectDB();

  const existing = await Review.findById(reviewId)
    .select("user status helpfulVotes helpfulCount")
    .lean();

  if (!existing) {
    throw serviceError("Review not found", 404);
  }
  if (!PUBLISHED_REVIEW_STATUSES.includes(existing.status)) {
    throw serviceError("Only published reviews can receive helpful votes", 400);
  }
  if (existing.user.toString() === userId.toString()) {
    throw serviceError("You cannot vote on your own review", 403);
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);

  // Attempt atomic vote addition when user has not voted yet
  const added = await Review.findOneAndUpdate(
    {
      _id: reviewId,
      status: { $in: PUBLISHED_REVIEW_STATUSES },
      user: { $ne: userObjectId },
      helpfulVotes: { $ne: userObjectId },
    },
    {
      $addToSet: { helpfulVotes: userObjectId },
      $inc: { helpfulCount: 1 },
    },
    { new: true },
  )
    .select("helpfulVotes helpfulCount")
    .lean();

  if (added) {
    const count = Array.isArray(added.helpfulVotes)
      ? added.helpfulVotes.length
      : Number(added.helpfulCount) || 0;
    return { hasVoted: true, helpfulCount: count };
  }

  // User had already voted: atomically remove their vote
  const removed = await Review.findOneAndUpdate(
    {
      _id: reviewId,
      status: { $in: PUBLISHED_REVIEW_STATUSES },
      helpfulVotes: userObjectId,
    },
    {
      $pull: { helpfulVotes: userObjectId },
      $inc: { helpfulCount: -1 },
    },
    { new: true },
  )
    .select("helpfulVotes helpfulCount")
    .lean();

  if (removed) {
    const count = Math.max(
      0,
      Array.isArray(removed.helpfulVotes)
        ? removed.helpfulVotes.length
        : Number(removed.helpfulCount) || 0,
    );
    if (removed.helpfulCount !== count) {
      await Review.updateOne(
        { _id: reviewId },
        { $set: { helpfulCount: count } },
      );
    }
    return { hasVoted: false, helpfulCount: count };
  }

  throw serviceError("Could not update helpful vote", 409);
}

export async function isReviewImageReferenced(publicId) {
  if (!publicId) return false;
  await connectDB();
  const exists = await Review.exists({ "images.publicId": publicId });
  return Boolean(exists);
}

/**
 * Enriches serialized customer orders with per-product review eligibility and
 * any existing published review authored by the customer.
 */
export async function enrichCustomerOrdersWithReviews(orders = [], userId) {
  if (!Array.isArray(orders) || orders.length === 0 || !userId) {
    return orders;
  }

  const eligibleProductIds = new Set();
  for (const order of orders) {
    if (
      order?.orderStatus !== ORDER_STATUS.DELIVERED ||
      order?.cancellation?.isCancelled === true
    ) {
      continue;
    }
    for (const item of order.items || []) {
      const pid = item?.product?._id
        ? item.product._id.toString()
        : item?.product?.toString();
      if (
        pid &&
        mongoose.Types.ObjectId.isValid(pid) &&
        isOrderEligibleForVerifiedReview(order, userId, pid)
      ) {
        eligibleProductIds.add(pid);
      }
    }
  }

  if (eligibleProductIds.size === 0) {
    return orders.map((order) => ({
      ...order,
      canReviewOrder: false,
      items: (order.items || []).map((item) => ({
        ...item,
        canReview: false,
        existingReview: null,
      })),
    }));
  }

  await connectDB();
  const existingReviews = await Review.find({
    user: userId,
    product: { $in: Array.from(eligibleProductIds) },
  })
    .select("product rating title description images adminReply createdAt updatedAt")
    .lean();

  const reviewByProductId = new Map();
  for (const doc of existingReviews) {
    const pid = doc.product?.toString();
    if (!pid) continue;
    reviewByProductId.set(pid, {
      id: doc._id.toString(),
      _id: doc._id.toString(),
      productId: pid,
      rating: Number(doc.rating) || 0,
      title: doc.title,
      description: doc.description,
      images: Array.isArray(doc.images)
        ? doc.images.map((img) => ({
            url: img.url,
            publicId: img.publicId,
            alt: img.alt || "",
          }))
        : [],
      adminReply: serializePublicAdminReply(doc.adminReply),
      createdAt:
        doc.createdAt instanceof Date
          ? doc.createdAt.toISOString()
          : doc.createdAt || null,
      updatedAt:
        doc.updatedAt instanceof Date
          ? doc.updatedAt.toISOString()
          : doc.updatedAt || null,
    });
  }

  return orders.map((order) => {
    let canReviewOrder = false;
    const enrichedItems = (order.items || []).map((item) => {
      const pid = item?.product?._id
        ? item.product._id.toString()
        : item?.product?.toString();
      const canReview = Boolean(
        pid && isOrderEligibleForVerifiedReview(order, userId, pid),
      );
      if (canReview) canReviewOrder = true;

      return {
        ...item,
        canReview,
        existingReview: canReview && pid ? reviewByProductId.get(pid) || null : null,
      };
    });

    return {
      ...order,
      canReviewOrder,
      items: enrichedItems,
    };
  });
}
