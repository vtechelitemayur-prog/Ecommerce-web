import mongoose from "mongoose";

const ProductVariantSchema = new mongoose.Schema(
  {
    size: {
      type: String,
      trim: true,
      default: "Standard",
    },
    color: {
      type: String,
      trim: true,
      default: "Standard",
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Stock quantity cannot be negative"],
    },
  },
  { _id: true },
);

const ProductImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, "Image URL is required"],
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
  { _id: false },
);

const ProductSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      minlength: [2, "Product name must be at least 2 characters long"],
      maxlength: [150, "Product name cannot exceed 150 characters"],
    },
    slug: {
      type: String,
      required: [true, "Product slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
    },
    shortDescription: {
      type: String,
      trim: true,
      default: "",
      maxlength: [300, "Short description cannot exceed 300 characters"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      index: true,
    },
    brand: {
      type: String,
      trim: true,
      default: "Mayur Poshak",
    },
    price: {
      type: Number,
      required: [true, "Selling price is required"],
      min: [0, "Price cannot be negative"],
    },
    originalPrice: {
      type: Number,
      default: null,
      min: [0, "Original price cannot be negative"],
    },
    images: {
      type: [ProductImageSchema],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.length > 0;
        },
        message: "At least one product image is required",
      },
    },
    sizes: {
      type: [String],
      default: [],
    },
    colors: {
      type: [String],
      default: [],
    },
    SKU: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Overall stock cannot be negative"],
      index: true,
    },
    variants: {
      type: [ProductVariantSchema],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ["active", "draft", "archived"],
        message: "{VALUE} is not a valid product status",
      },
      default: "active",
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isNewArrival: {
      type: Boolean,
      default: false,
      index: true,
    },
    isBestSeller: {
      type: Boolean,
      default: false,
      index: true,
    },
    // Global merchandising position. Lower values appear first in the
    // customer-facing listing. Managed only by the admin reorder endpoint;
    // new products are appended to the end.
    sortOrder: {
      type: Number,
      index: true,
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    numReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    reviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Virtual for single primary image URL (used by cards & listings)
ProductSchema.virtual("image").get(function () {
  if (this.images && this.images.length > 0) {
    return this.images[0].url;
  }
  return "";
});

// Compound indexes for high-performance storefront queries
ProductSchema.index({ status: 1, category: 1, price: 1 });
ProductSchema.index({ status: 1, isFeatured: 1, createdAt: -1 });
ProductSchema.index({ status: 1, isNewArrival: 1, createdAt: -1 });
ProductSchema.index({ status: 1, sortOrder: 1, createdAt: -1 });
ProductSchema.index({ name: "text", description: "text", brand: "text" });

// Admin catalog listing (GET /api/products?sort=newest), the default admin view.
// Sorted newest-first across all statuses, and the same view filtered by status.
ProductSchema.index({ createdAt: -1 });
ProductSchema.index({ status: 1, createdAt: -1 });

// Helper to generate a clean URL-friendly slug
export function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with -
    .replace(/[^\w-]+/g, "") // Remove all non-word chars
    .replace(/--+/g, "-") // Replace multiple - with single -
    .replace(/^-+/, "") // Trim - from start of text
    .replace(/-+$/, ""); // Trim - from end of text
}

// Auto-sync overall stock with variants before saving if variants are defined
ProductSchema.pre("save", function () {
  if (this.variants && this.variants.length > 0) {
    const totalVariantStock = this.variants.reduce(
      (sum, v) => sum + (Number(v.stock) || 0),
      0,
    );
    this.stock = totalVariantStock;
  }

  if (!this.slug && this.name) {
    this.slug = slugify(this.name);
  }

  if (this.isModified("numReviews")) {
    const syncedCount = Math.max(0, Number(this.numReviews) || 0);
    this.numReviews = syncedCount;
    this.reviews = syncedCount;
  } else if (this.isModified("reviews") || this.isNew) {
    const syncedCount = Math.max(0, Number(this.numReviews ?? this.reviews) || 0);
    this.numReviews = syncedCount;
    this.reviews = syncedCount;
  }
});

// Safe representation for frontend
ProductSchema.methods.toSafeObject = function () {
  const formattedVariants = Array.isArray(this.variants)
    ? this.variants.map((v) => ({
        _id: v._id ? v._id.toString() : undefined,
        id: v._id
          ? v._id.toString()
          : v.sku || `${v.size || ""}-${v.color || ""}`,
        size: v.size || "Standard",
        color: v.color || "Standard",
        sku: v.sku || "",
        stock: Number(v.stock) || 0,
      }))
    : [];

  return {
    _id: this._id.toString(),
    id: this._id.toString(),
    name: this.name,
    slug: this.slug,
    description: this.description,
    shortDescription: this.shortDescription || "",
    category: this.category,
    brand: this.brand || "Mayur Poshak",
    price: this.price,
    originalPrice: this.originalPrice,
    image: this.images?.[0]?.url || "",
    images:
      this.images?.map((img) => (typeof img === "string" ? img : img.url)) ||
      [],
    sizes: this.sizes || [],
    colors: this.colors || [],
    SKU: this.SKU || "",
    stock: this.stock,
    variants: formattedVariants,
    status: this.status,
    isFeatured: this.isFeatured,
    isNewArrival: this.isNewArrival,
    isBestSeller: this.isBestSeller,
    sortOrder: this.sortOrder ?? null,
    rating: Number(this.rating) || 0,
    numReviews: Number(this.numReviews ?? this.reviews) || 0,
    reviews: Number(this.numReviews ?? this.reviews) || 0,
    tags: this.tags || [],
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

export default mongoose.models.Product ||
  mongoose.model("Product", ProductSchema);
