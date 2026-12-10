import mongoose from "mongoose";
import { slugify } from "./Product.js";

const CategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      unique: true,
      minlength: [2, "Category name must be at least 2 characters long"],
      maxlength: [100, "Category name cannot exceed 100 characters"],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    image: {
      url: {
        type: String,
        required: [true, "Category image is required"],
        trim: true,
      },
      publicId: {
        type: String,
        default: null,
      },
      alt: {
        type: String,
        default: "",
      },
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    // Storefront display order. Lower values appear first.
    sortOrder: {
      type: Number,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Virtual for the category image URL (used by storefront cards & tabs).
CategorySchema.virtual("imageUrl").get(function () {
  return this.image?.url || "";
});

// Keep the slug and image alt text in sync before saving.
CategorySchema.pre("save", function () {
  if (this.isModified("name") || !this.slug) {
    this.slug = slugify(this.name) || `category-${Date.now()}`;
  }

  if (!this.image) {
    this.image = {};
  }
  if (!this.image.alt && this.name) {
    this.image.alt = this.name;
  }
});

// Safe representation for the frontend / API responses.
CategorySchema.methods.toSafeObject = function () {
  return {
    _id: this._id.toString(),
    id: this._id.toString(),
    name: this.name,
    slug: this.slug,
    image: this.image?.url || "",
    imageObject: {
      url: this.image?.url || "",
      publicId: this.image?.publicId || null,
      alt: this.image?.alt || this.name || "",
    },
    isActive: this.isActive !== false,
    sortOrder: this.sortOrder ?? null,
    createdAt:
      this.createdAt instanceof Date
        ? this.createdAt.toISOString()
        : this.createdAt,
    updatedAt:
      this.updatedAt instanceof Date
        ? this.updatedAt.toISOString()
        : this.updatedAt,
  };
};

export default mongoose.models.Category ||
  mongoose.model("Category", CategorySchema);
