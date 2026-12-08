import mongoose from "mongoose";

export const REVIEW_STATUS = Object.freeze({
  PUBLISHED: "published",
});

export const PUBLISHED_REVIEW_STATUSES = Object.freeze([
  "published",
  "approved",
]);

export const MAX_REVIEW_IMAGES = 5;

const AdminReplySchema = new mongoose.Schema(
  {
    message: {
      type: String,
      default: "",
      trim: true,
      maxlength: [1000, "Store reply cannot exceed 1000 characters"],
    },
    repliedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    repliedAt: {
      type: Date,
      default: null,
    },
    updatedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
);

const ReviewImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, "Review image URL is required"],
      trim: true,
    },
    publicId: {
      type: String,
      required: [true, "Review image Cloudinary publicId is required"],
      trim: true,
    },
    alt: {
      type: String,
      default: "",
      trim: true,
      maxlength: [160, "Image alt text cannot exceed 160 characters"],
    },
  },
  { _id: false },
);

const ReviewSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product reference is required"],
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer reference is required"],
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
    rating: {
      type: Number,
      required: [true, "Star rating is required"],
      min: [1, "Rating must be at least 1 star"],
      max: [5, "Rating cannot exceed 5 stars"],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: "Rating must be a whole number between 1 and 5",
      },
    },
    title: {
      type: String,
      required: [true, "Review title is required"],
      trim: true,
      minlength: [3, "Review title must be at least 3 characters"],
      maxlength: [120, "Review title cannot exceed 120 characters"],
    },
    description: {
      type: String,
      required: [true, "Review description is required"],
      trim: true,
      minlength: [10, "Review description must be at least 10 characters"],
      maxlength: [2000, "Review description cannot exceed 2000 characters"],
    },
    images: {
      type: [ReviewImageSchema],
      default: [],
      validate: {
        validator: (items) =>
          !Array.isArray(items) || items.length <= MAX_REVIEW_IMAGES,
        message: `You can upload up to ${MAX_REVIEW_IMAGES} images per review`,
      },
    },
    status: {
      type: String,
      enum: {
        values: PUBLISHED_REVIEW_STATUSES,
        message: "{VALUE} is not a valid review status",
      },
      default: REVIEW_STATUS.PUBLISHED,
      index: true,
    },
    isVerifiedPurchase: {
      type: Boolean,
      default: false,
      index: true,
    },
    helpfulVotes: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],
      default: [],
    },
    helpfulCount: {
      type: Number,
      default: 0,
      min: [0, "Helpful votes cannot be negative"],
    },
    adminReply: {
      type: AdminReplySchema,
      default: () => ({
        message: "",
        repliedBy: null,
        repliedAt: null,
        updatedAt: null,
      }),
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Prevent duplicate reviews by the same customer for the same product
ReviewSchema.index({ product: 1, user: 1 }, { unique: true });

// Efficient storefront and admin query indexes
ReviewSchema.index({ product: 1, status: 1, createdAt: -1 });
ReviewSchema.index({ product: 1, status: 1, rating: -1 });
ReviewSchema.index({ user: 1, createdAt: -1 });
ReviewSchema.index({ status: 1, createdAt: -1 });
ReviewSchema.index({ status: 1, isVerifiedPurchase: 1 });

ReviewSchema.methods.toSafeObject = function () {
  return {
    _id: this._id.toString(),
    id: this._id.toString(),
    product: this.product?._id
      ? this.product._id.toString()
      : this.product?.toString() || null,
    user: this.user?._id
      ? this.user._id.toString()
      : this.user?.toString() || null,
    order: this.order?._id
      ? this.order._id.toString()
      : this.order?.toString() || null,
    rating: Number(this.rating) || 0,
    title: this.title,
    description: this.description,
    images: Array.isArray(this.images)
      ? this.images.map((img) => ({
          url: img.url,
          publicId: img.publicId,
          alt: img.alt || "",
        }))
      : [],
    status: this.status,
    isVerifiedPurchase: Boolean(this.isVerifiedPurchase),
    helpfulCount: Number(this.helpfulCount) || 0,
    adminReply:
      this.adminReply && this.adminReply.message
        ? {
            message: this.adminReply.message,
            repliedAt:
              this.adminReply.repliedAt instanceof Date
                ? this.adminReply.repliedAt.toISOString()
                : this.adminReply.repliedAt || null,
            updatedAt:
              this.adminReply.updatedAt instanceof Date
                ? this.adminReply.updatedAt.toISOString()
                : this.adminReply.updatedAt || null,
          }
        : null,
    createdAt:
      this.createdAt instanceof Date
        ? this.createdAt.toISOString()
        : this.createdAt || null,
    updatedAt:
      this.updatedAt instanceof Date
        ? this.updatedAt.toISOString()
        : this.updatedAt || null,
  };
};

export default mongoose.models.Review || mongoose.model("Review", ReviewSchema);
