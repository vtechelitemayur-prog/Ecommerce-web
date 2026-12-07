import { MAX_REVIEW_IMAGES, REVIEW_STATUS } from "../models/Review.js";

export const REVIEW_IMAGE_FOLDER = "mayur-poshak/reviews";
export const ALLOWED_REVIEW_FIELDS = ["rating", "title", "description", "images"];
export const PROTECTED_REVIEW_FIELDS = [
  "status",
  "isVerifiedPurchase",
  "order",
  "helpfulVotes",
  "helpfulCount",
  "moderatedBy",
  "moderatedAt",
  "rejectionReason",
  "user",
  "product",
  "ratingSum",
  "numReviews",
];

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function validateReviewImageItem(image) {
  if (!isPlainObject(image)) {
    return "Each review image must be a valid image object";
  }

  const url = typeof image.url === "string" ? image.url.trim() : "";
  const publicId = typeof image.publicId === "string" ? image.publicId.trim() : "";

  if (!url || (!url.startsWith("https://") && !url.startsWith("http://"))) {
    return "Each review image must include a valid URL";
  }
  if (!publicId || !publicId.startsWith(`${REVIEW_IMAGE_FOLDER}/`)) {
    return "Each review image must belong to the review uploads folder";
  }
  if (
    image.alt !== undefined &&
    (typeof image.alt !== "string" || image.alt.trim().length > 160)
  ) {
    return "Image alt text must not exceed 160 characters";
  }
  return null;
}

export function validateReviewInput(body, { partial = false } = {}) {
  if (!isPlainObject(body)) {
    return "Invalid review request body";
  }

  const keys = Object.keys(body);
  if (partial && keys.length === 0) {
    return "Provide at least one field to update";
  }

  for (const field of keys) {
    if (PROTECTED_REVIEW_FIELDS.includes(field)) {
      return `Field "${field}" cannot be set by customers`;
    }
    if (!ALLOWED_REVIEW_FIELDS.includes(field)) {
      return `Unsupported field: ${field}`;
    }
  }

  if (!partial || Object.hasOwn(body, "rating")) {
    const numericRating = Number(body.rating);
    if (
      typeof body.rating !== "number" ||
      !Number.isInteger(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      return "Rating must be a whole number between 1 and 5";
    }
  }

  if (!partial || Object.hasOwn(body, "title")) {
    if (
      typeof body.title !== "string" ||
      body.title.trim().length < 3 ||
      body.title.trim().length > 120
    ) {
      return "Review title must be between 3 and 120 characters";
    }
  }

  if (!partial || Object.hasOwn(body, "description")) {
    if (
      typeof body.description !== "string" ||
      body.description.trim().length < 10 ||
      body.description.trim().length > 2000
    ) {
      return "Review description must be between 10 and 2000 characters";
    }
  }

  if (Object.hasOwn(body, "images")) {
    if (!Array.isArray(body.images)) {
      return "Review images must be a list";
    }
    if (body.images.length > MAX_REVIEW_IMAGES) {
      return `You can upload up to ${MAX_REVIEW_IMAGES} images per review`;
    }

    const seenPublicIds = new Set();
    for (const image of body.images) {
      const imageError = validateReviewImageItem(image);
      if (imageError) return imageError;
      const pid = image.publicId.trim();
      if (seenPublicIds.has(pid)) {
        return "Duplicate review images are not allowed";
      }
      seenPublicIds.add(pid);
    }
  }

  return null;
}

export function validateReviewModerationInput(body) {
  if (!isPlainObject(body)) {
    return "Invalid moderation request body";
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    return "Moderation status is required";
  }
  for (const field of keys) {
    if (!["status", "rejectionReason"].includes(field)) {
      return `Unsupported moderation field: ${field}`;
    }
  }

  const validStatuses = Object.values(REVIEW_STATUS);
  if (typeof body.status !== "string" || !validStatuses.includes(body.status)) {
    return "Status must be pending, approved, or rejected";
  }

  if (body.rejectionReason !== undefined) {
    if (typeof body.rejectionReason !== "string") {
      return "Rejection reason must be text";
    }
    if (body.rejectionReason.trim().length > 500) {
      return "Rejection reason must not exceed 500 characters";
    }
  }

  if (body.status === REVIEW_STATUS.REJECTED) {
    const reason =
      typeof body.rejectionReason === "string"
        ? body.rejectionReason.trim()
        : "";
    if (reason.length < 3) {
      return "Please provide a rejection reason (at least 3 characters)";
    }
  }

  return null;
}
