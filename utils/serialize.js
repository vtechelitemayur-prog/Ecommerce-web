/**
 * utils/serialize.js
 * 
 * Reusable serialization helpers for Next.js 16 / React 19 Server Components.
 * Converts Mongoose documents, MongoDB BSON ObjectIds, Dates, and nested
 * variant subdocuments into safe, pure plain JavaScript objects before passing
 * them across Server-to-Client Component boundaries.
 * 
 * Eliminates:
 * - MongoDB BSON ObjectId instances (which have .toJSON() methods)
 * - Mongoose Document metadata & symbols
 * - Non-plain subdocument instances
 */

/**
 * Serializes a single product object or Mongoose document into a plain object.
 * Guarantees that all nested variant IDs, timestamps, and images are pure primitives.
 */
export function serializeProduct(rawProduct) {
  if (!rawProduct) return null;

  // Handle Mongoose document if .toObject() exists
  const p =
    typeof rawProduct.toObject === "function"
      ? rawProduct.toObject({ virtuals: true })
      : rawProduct;

  const idStr = p._id ? p._id.toString() : p.id ? String(p.id) : "";

  // Normalize image list to plain string URLs
  const images = Array.isArray(p.images)
    ? p.images
        .map((img) => {
          if (!img) return null;
          if (typeof img === "string") return img.trim();
          if (typeof img === "object" && img.url) return String(img.url).trim();
          return null;
        })
        .filter(Boolean)
    : [];

  const primaryImage =
    (typeof p.image === "string" && p.image.trim()) ||
    images[0] ||
    "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";

  // Deeply serialize variants array (convert nested variant _id to string)
  const variants = Array.isArray(p.variants)
    ? p.variants.map((v) => {
        const variantId = v._id ? v._id.toString() : v.id ? String(v.id) : undefined;
        return {
          _id: variantId,
          id: variantId || v.sku || `${v.size || ""}-${v.color || ""}`,
          size: String(v.size || "Standard"),
          color: String(v.color || "Standard"),
          sku: String(v.sku || ""),
          stock: Number(v.stock) || 0,
        };
      })
    : [];

  return {
    _id: idStr,
    id: idStr,
    name: String(p.name || ""),
    slug: String(p.slug || ""),
    description: String(p.description || ""),
    shortDescription: String(p.shortDescription || ""),
    category: String(p.category || ""),
    brand: String(p.brand || "Mayur Poshak"),
    price: Number(p.price) || 0,
    originalPrice: p.originalPrice !== null && p.originalPrice !== undefined ? Number(p.originalPrice) : null,
    image: primaryImage,
    images: images.length > 0 ? images : [primaryImage],
    sizes: Array.isArray(p.sizes) ? p.sizes.map(String) : [],
    colors: Array.isArray(p.colors) ? p.colors.map(String) : [],
    SKU: String(p.SKU || ""),
    stock: Number(p.stock) || 0,
    variants,
    status: String(p.status || "active"),
    // Best Seller is an independent admin-controlled flag. `bestseller` is kept
    // as a legacy alias so existing components keep working.
    isBestSeller: !!(p.isBestSeller ?? p.bestseller),
    bestseller: !!(p.isBestSeller ?? p.bestseller),
    isFeatured: !!(p.isFeatured ?? p.featured),
    isNewArrival: !!p.isNewArrival,
    sortOrder: p.sortOrder ?? null,
    rating: p.rating !== undefined && p.rating !== null ? Number(p.rating) || 0 : 0,
    numReviews: Number(p.numReviews ?? p.reviews) || 0,
    reviews: Number(p.numReviews ?? p.reviews) || 0,
    tags: Array.isArray(p.tags) ? p.tags.map(String) : [],
    createdAt:
      p.createdAt instanceof Date
        ? p.createdAt.toISOString()
        : p.createdAt
        ? String(p.createdAt)
        : null,
    updatedAt:
      p.updatedAt instanceof Date
        ? p.updatedAt.toISOString()
        : p.updatedAt
        ? String(p.updatedAt)
        : null,
  };
}

/**
 * Serializes an array of products into safe plain JavaScript objects.
 */
export function serializeProducts(productsList) {
  if (!Array.isArray(productsList)) return [];
  return productsList.map(serializeProduct).filter(Boolean);
}
