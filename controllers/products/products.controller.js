import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { slugify } from "@/models/Product";
import {
  applyProductOrder,
  createProduct,
  findProductByIdentifier,
  findProductBySKU,
  queryMaxSortOrder,
  queryProductCounts,
  queryProducts,
  queryPublicProductPoolIds,
} from "@/services/products/products.service";
import {
  getProductDisplayLimit,
  setProductDisplayLimit,
} from "@/services/settings/settings.service";
import { normalizeProductDisplayLimit } from "@/constants/merchandising";
import { authenticateRequest, hasPermission } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { validateNewProductInput } from "@/validators/products";
import { LOW_STOCK_THRESHOLD } from "@/utils/product-inventory";

/**
 * GET /api/products
 * Public: returns active products with pagination, search, and category filters.
 * Admin: can view draft/archived, low-stock, and admin metrics.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "12", 10)));
    const skip = (page - 1) * limit;

    const search = searchParams.get("search")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const statusParam = searchParams.get("status")?.trim() || "";
    const sortParam = searchParams.get("sort")?.trim() || "newest";
    const includeCounts = searchParams.get("includeCounts") !== "false";
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const isFeatured = searchParams.get("isFeatured");
    const isNewArrival = searchParams.get("isNewArrival");
    const lowStock = searchParams.get("lowStock") === "true";

    // Check optional admin status for viewing drafts or archived products
    const authResult = await authenticateRequest(request);
    if (
      authResult.authenticated &&
      authResult.user.role === "admin" &&
      !hasPermission(authResult.user, "products.view")
    ) {
      return jsonError("Forbidden: Product viewing permission required.", 403);
    }
    const isAdmin =
      authResult.authenticated &&
      hasPermission(authResult.user, "products.view");

    // Build Query
    const query = {};

    // Status filtering: Public ALWAYS gets active products only
    if (!isAdmin) {
      query.status = "active";
    } else if (statusParam && statusParam !== "all") {
      query.status = statusParam;
    }

    // Category filter
    if (category && category !== "All") {
      query.category = category;
    }

    // Search query (name, description, brand, or SKU)
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escapedSearch, "i");
      query.$or = [
        { name: searchRegex },
        { description: searchRegex },
        { brand: searchRegex },
        { SKU: searchRegex },
      ];
    }

    // Price range
    if (minPrice !== null && minPrice !== undefined && minPrice !== "") {
      query.price = { ...(query.price || {}), $gte: Number(minPrice) };
    }
    if (maxPrice !== null && maxPrice !== undefined && maxPrice !== "") {
      query.price = { ...(query.price || {}), $lte: Number(maxPrice) };
    }

    // Featured / New Arrival flags
    if (isFeatured === "true") query.isFeatured = true;
    if (isNewArrival === "true") query.isNewArrival = true;

    // Exclude out-of-stock products from the low-stock category.
    if (lowStock) {
      query.stock = { $gt: 0, $lte: LOW_STOCK_THRESHOLD };
      query.status = { $ne: "archived" };
    } else if (!isAdmin) {
      // Public storefront never shows zero-stock products.
      query.stock = { $gt: 0 };
    }

    // Public storefront: restrict the visible set to the admin-managed pool.
    // The pool is the first N active, in-stock products in the saved
    // merchandising order ("all" disables the cap). Filters above are applied
    // within this pool, so products beyond the limit never reach customers.
    let publicPoolIds = null;
    if (!isAdmin) {
      const displayLimit = await getProductDisplayLimit();
      if (displayLimit !== "all") {
        publicPoolIds = await queryPublicProductPoolIds(displayLimit);
        query._id = { $in: publicPoolIds };
      }
    }

    // Sort mapping
    let sort = { createdAt: -1 };
    switch (sortParam) {
      case "price-asc":
        sort = { price: 1 };
        break;
      case "price-desc":
        sort = { price: -1 };
        break;
      case "rating":
        sort = { rating: -1 };
        break;
      case "oldest":
        sort = { createdAt: 1 };
        break;
      case "stock-asc":
        sort = { stock: 1 };
        break;
      case "stock-desc":
        sort = { stock: -1 };
        break;
      case "featured":
        sort = { isFeatured: -1, createdAt: -1 };
        break;
      default:
        sort = { createdAt: -1 };
    }

    // The customer-facing default view follows the admin merchandising order.
    if (!isAdmin && sortParam === "newest") {
      sort = { sortOrder: 1, createdAt: -1 };
    }

    const [productsResult, productCounts] = await Promise.all([
      queryProducts(query, sort, skip, limit),
      isAdmin && includeCounts ? queryProductCounts() : Promise.resolve(null),
    ]);
    const [rawProducts, totalCount] = productsResult;

    // Admin metrics (counts by status)
    let counts = null;
    if (productCounts) {
      counts = {
        total: productCounts.total,
        active: productCounts.active,
        draft: productCounts.draft,
        archived: productCounts.archived,
        lowStock: productCounts.lowStock,
      };
    }

    const safeProducts = rawProducts.map((p) => ({
      _id: p._id.toString(),
      id: p._id.toString(),
      name: p.name,
      slug: p.slug,
      description: p.description,
      shortDescription: p.shortDescription || "",
      category: p.category,
      brand: p.brand || "Mayur Poshak",
      price: p.price,
      originalPrice: p.originalPrice,
      image: p.images?.[0]?.url || "",
      images: p.images?.map((img) => (typeof img === "string" ? img : img.url)) || [],
      imageObjects: p.images || [],
      sizes: p.sizes || [],
      colors: p.colors || [],
      SKU: p.SKU || "",
      stock: p.stock || 0,
      variants: p.variants || [],
      status: p.status || "active",
      isFeatured: !!p.isFeatured,
      isNewArrival: !!p.isNewArrival,
      isBestSeller: !!p.isBestSeller,
      bestseller: !!p.isBestSeller,
      sortOrder: p.sortOrder ?? null,
      rating: p.rating !== undefined && p.rating !== null ? Number(p.rating) || 0 : 0,
      numReviews: Number(p.numReviews ?? p.reviews) || 0,
      reviews: Number(p.numReviews ?? p.reviews) || 0,
      tags: p.tags || [],
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    return NextResponse.json(
      {
        success: true,
        products: safeProducts,
        pagination: {
          total: totalCount,
          page,
          limit,
          totalPages: Math.ceil(totalCount / limit) || 1,
          hasMore: page * limit < totalCount,
        },
        counts,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, must-revalidate",
        },
      }
    );
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Get Products API Error]:", error);
    return jsonError("Failed to fetch products", 500);
  }
}

/**
 * POST /api/products
 * Protected: Admin only. Creates a new product.
 */
export async function POST(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (!hasPermission(authResult.user, "products.create")) {
      return jsonError("Forbidden: Product creation permission required.", 403);
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return jsonError("Invalid JSON request body", 400);
    }

    const {
      name,
      slug: customSlug,
      description,
      shortDescription,
      category,
      brand,
      price,
      originalPrice,
      images,
      sizes,
      colors,
      SKU,
      stock,
      variants,
      status,
      isFeatured,
      isNewArrival,
      isBestSeller,
      tags,
    } = body;

    const validationError = validateNewProductInput(body);
    if (validationError) return jsonError(validationError, 400);
    const parsedPrice = Number(price);

    const formattedImages = Array.isArray(images)
      ? images
          .map((img) => {
            if (typeof img === "string") return { url: img.trim() };
            if (img && img.url) return { url: img.url.trim(), publicId: img.publicId, alt: img.alt || name };
            return null;
          })
          .filter(Boolean)
      : [];

    if (formattedImages.length === 0) {
      return jsonError("At least one product image is required", 400);
    }

    // Generate and ensure unique slug
    let generatedSlug = (customSlug ? slugify(customSlug) : slugify(name)) || `product-${Date.now()}`;
    const slugExists = await findProductByIdentifier({ slug: generatedSlug });
    if (slugExists) {
      generatedSlug = `${generatedSlug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    // Format variants if provided
    const formattedVariants = Array.isArray(variants)
      ? variants.map((v) => ({
          size: v.size?.trim() || "Standard",
          color: v.color?.trim() || "Standard",
          sku: v.sku?.trim()?.toUpperCase() || "",
          stock: Math.max(0, parseInt(v.stock, 10) || 0),
        }))
      : [];

    // Calculate total stock from variants or fallback to general stock
    let totalStock = Math.max(0, parseInt(stock, 10) || 0);
    if (formattedVariants.length > 0) {
      totalStock = formattedVariants.reduce((sum, v) => sum + v.stock, 0);
    }

    // Unique SKU check if SKU is supplied
    const trimmedSKU = SKU ? SKU.trim().toUpperCase() : undefined;
    if (trimmedSKU) {
      const skuExists = await findProductBySKU(trimmedSKU);
      if (skuExists) {
        return jsonError(`A product with SKU "${trimmedSKU}" already exists`, 409);
      }
    }

    // New products are appended to the end of the merchandising order.
    const nextSortOrder = (await queryMaxSortOrder()) + 1;

    const newProduct = await createProduct({
      name: name.trim(),
      slug: generatedSlug,
      description: description.trim(),
      shortDescription: shortDescription?.trim() || "",
      category: category.trim(),
      brand: brand?.trim() || "Mayur Poshak",
      price: parsedPrice,
      originalPrice:
        originalPrice === undefined ||
        originalPrice === null ||
        originalPrice === ""
          ? null
          : Number(originalPrice),
      images: formattedImages,
      sizes: Array.isArray(sizes) ? sizes.map((s) => s.trim()).filter(Boolean) : [],
      colors: Array.isArray(colors) ? colors.map((c) => c.trim()).filter(Boolean) : [],
      SKU: trimmedSKU,
      stock: totalStock,
      variants: formattedVariants,
      status: status || "active",
      isFeatured: !!isFeatured,
      isNewArrival: !!isNewArrival,
      isBestSeller: !!isBestSeller,
      sortOrder: nextSortOrder,
      tags: Array.isArray(tags) ? tags.map((t) => t.trim()).filter(Boolean) : [],
    });

    // Revalidate customer storefront cache immediately
    try {
      revalidatePath("/");
      revalidatePath("/products");
      revalidatePath(`/products/${newProduct.slug}`);
      revalidatePath(`/products/${newProduct._id}`);
      revalidatePath("/admin/products");
    } catch (revalErr) {
      console.warn("Revalidation warning on product creation:", revalErr);
    }

    return jsonSuccess(
      {
        message: "Product created successfully",
        product: newProduct.toSafeObject(),
      },
      201
    );
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Create Product API Error]:", error);

    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] || "field";
      return jsonError(`A product with this ${field} already exists`, 409);
    }

    return jsonError(error.message || "Failed to create product", 500);
  }
}

/**
 * PUT /api/products/reorder
 * Protected: Admin only. Persists the full customer-facing product order.
 * Body: { orderedIds: [productId, ...] } — the array index becomes the product
 * merchandising position (0 = first).
 */
export async function reorderProducts(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }
    if (!hasPermission(authResult.user, "products.edit")) {
      return jsonError("Forbidden: Product editing permission required.", 403);
    }

    const body = await request.json().catch(() => null);
    const orderedIds = Array.isArray(body?.orderedIds) ? body.orderedIds : null;
    if (!orderedIds || orderedIds.length === 0) {
      return jsonError("An ordered list of product IDs is required", 400);
    }
    if (
      orderedIds.some(
        (id) => typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id),
      )
    ) {
      return jsonError("All product IDs must be valid", 400);
    }

    const result = await applyProductOrder(orderedIds);

    try {
      revalidatePath("/");
      revalidatePath("/products");
      revalidatePath("/admin/products");
    } catch (revalErr) {
      console.warn("Revalidation warning on product reorder:", revalErr);
    }

    return jsonSuccess({
      message: "Product order updated successfully",
      updated: result?.modifiedCount ?? orderedIds.length,
    });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Reorder Products API Error]:", error);
    return jsonError("Failed to update product order", 500);
  }
}

/**
 * GET /api/products/merchandising
 * Protected: Admin only. Returns the storefront merchandising settings.
 */
export async function getMerchandisingSettings(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }
    if (!hasPermission(authResult.user, "products.view")) {
      return jsonError("Forbidden: Product viewing permission required.", 403);
    }

    const productDisplayLimit = await getProductDisplayLimit();
    return jsonSuccess({ settings: { productDisplayLimit } });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Get Merchandising Settings API Error]:", error);
    return jsonError("Failed to load merchandising settings", 500);
  }
}

/**
 * PUT /api/products/merchandising
 * Protected: Admin only. Saves the customer-facing product display limit.
 * Body: { productDisplayLimit: 10 | 20 | 30 | 50 | "all" }
 */
export async function updateMerchandisingSettings(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }
    if (!hasPermission(authResult.user, "products.edit")) {
      return jsonError("Forbidden: Product editing permission required.", 403);
    }

    const body = await request.json().catch(() => null);
    const normalized = normalizeProductDisplayLimit(body?.productDisplayLimit);
    if (normalized === null) {
      return jsonError(
        "Display limit must be Top 10, 20, 30, 50, or All Products",
        400,
      );
    }

    const saved = await setProductDisplayLimit(normalized);

    try {
      revalidatePath("/");
      revalidatePath("/products");
      revalidatePath("/admin/products");
    } catch (revalErr) {
      console.warn("Revalidation warning on display limit update:", revalErr);
    }

    return jsonSuccess({
      message: "Storefront display limit updated",
      settings: { productDisplayLimit: saved },
    });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Update Merchandising Settings API Error]:", error);
    return jsonError("Failed to update merchandising settings", 500);
  }
}
