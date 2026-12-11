import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { slugify } from "@/models/Product";
import {
  createCategory,
  deleteCategoryById,
  findCategoryByIdentifier,
  findCategoryByName,
  queryCategories,
  queryCategoryCounts,
  queryMaxCategorySortOrder,
  saveCategory,
} from "@/services/categories/categories.service";
import { authenticateRequest, hasPermission } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import {
  CACHE_NS,
  CACHE_TTL,
  PUBLIC_CACHE_HEADERS,
  buildCacheKey,
  invalidateCache,
  withCache,
} from "@/lib/cache";
import {
  validateCategoryInput,
  validateCategoryPatch,  
} from "@/validators/categories";

function normalizeImage(image, fallbackAlt = "") {
  if (typeof image === "string") {
    return { url: image.trim(), publicId: null, alt: fallbackAlt };
  }
  if (image && typeof image === "object" && typeof image.url === "string") {
    return {
      url: image.url.trim(),
      publicId: image.publicId || null,
      alt: image.alt?.trim() || fallbackAlt,
    };
  }
  return null;
}

function revalidateCategoryPaths() {
  try {
    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath("/admin/categories");
  } catch (revalErr) {
    console.warn("Revalidation warning on category change:", revalErr);
  }
}

function serializeCategories(categories) {
  return categories.map((category) => ({
    _id: category._id.toString(),
    id: category._id.toString(),
    name: category.name,
    slug: category.slug,
    image: category.image?.url || "",
    imageObject: {
      url: category.image?.url || "",
      publicId: category.image?.publicId || null,
      alt: category.image?.alt || category.name || "",
    },
    isActive: category.isActive !== false,
    sortOrder: category.sortOrder ?? null,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  }));
}

/**
 * GET /api/categories
 * Public: returns only active categories (storefront).
 * Admin (categories.view): returns all categories with optional counts.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("includeInactive") === "true";
    const includeCounts = searchParams.get("includeCounts") === "true";

    const authResult = await authenticateRequest(request);
    const isAdmin =
      authResult.authenticated &&
      hasPermission(authResult.user, "categories.view");

    // Public storefront: the active category list is identical for every
    // visitor, so it is served from Redis and is safe to cache at the CDN.
    // Only privileged admins may view inactive categories, and that path is
    // never cached.
    if (!isAdmin) {
      const safeCategories = await withCache(
        buildCacheKey(CACHE_NS.categories, "active"),
        CACHE_TTL.categories,
        async () =>
          serializeCategories(await queryCategories({ isActive: true })),
      );

      return NextResponse.json(
        { success: true, categories: safeCategories, counts: null },
        { status: 200, headers: PUBLIC_CACHE_HEADERS },
      );
    }

    const query = includeInactive ? {} : { isActive: true };

    const [categories, counts] = await Promise.all([
      queryCategories(query),
      includeCounts ? queryCategoryCounts() : Promise.resolve(null),
    ]);

    return NextResponse.json(
      { success: true, categories: serializeCategories(categories), counts },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, must-revalidate" },
      },
    );
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Get Categories API Error]:", error);
    return jsonError("Failed to fetch categories", 500);
  }
}

/**
 * POST /api/categories
 * Protected: Admin only. Creates a new category.
 */
export async function POST(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }
    if (!hasPermission(authResult.user, "categories.create")) {
      return jsonError("Forbidden: Category creation permission required.", 403);
    }

    const body = await request.json().catch(() => null);
    const validationError = validateCategoryInput(body);
    if (validationError) return jsonError(validationError, 400);

    const trimmedName = body.name.trim();
    const existing = await findCategoryByName(trimmedName);
    if (existing) {
      return jsonError(`A category named "${trimmedName}" already exists`, 409);
    }

    const image = normalizeImage(body.image, trimmedName);

    // New categories are appended to the end of the storefront order.
    const nextSortOrder = (await queryMaxCategorySortOrder()) + 1;

    const category = await createCategory({
      name: trimmedName,
      slug: slugify(trimmedName) || `category-${Date.now()}`,
      image,
      isActive: body.isActive !== false,
      sortOrder: nextSortOrder,
    });

    revalidateCategoryPaths();
    await invalidateCache(CACHE_NS.categories);

    return jsonSuccess(
      {
        message: "Category created successfully",
        category: category.toSafeObject(),
      },
      201,
    );
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Create Category API Error]:", error);

    if (error.code === 11000) {
      return jsonError("A category with this name already exists", 409);
    }

    return jsonError(error.message || "Failed to create category", 500);
  }
}

/**
 * PUT /api/categories/[id]
 * Protected: Admin only. Updates a category (name, image, active state).
 */
export async function PUT(request, { params }) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }
    if (!hasPermission(authResult.user, "categories.edit")) {
      return jsonError("Forbidden: Category editing permission required.", 403);
    }

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("A valid category ID is required", 400);
    }

    const category = await findCategoryByIdentifier({ _id: id });
    if (!category) {
      return jsonError("Category not found", 404);
    }

    const body = await request.json().catch(() => null);
    const validationError = validateCategoryPatch(body);
    if (validationError) return jsonError(validationError, 400);

    if (body.name !== undefined) {
      const trimmedName = body.name.trim();
      if (trimmedName !== category.name) {
        const duplicate = await findCategoryByName(trimmedName, category._id);
        if (duplicate) {
          return jsonError(`A category named "${trimmedName}" already exists`, 409);
        }
      }
      category.name = trimmedName;
    }

    if (body.image !== undefined) {
      const image = normalizeImage(body.image, category.name);
      if (!image) {
        return jsonError("Category image is required", 400);
      }
      category.image = image;
    }

    if (body.isActive !== undefined) {
      category.isActive = body.isActive === true;
    }

    await saveCategory(category);

    revalidateCategoryPaths();
    await invalidateCache(CACHE_NS.categories);

    return jsonSuccess({
      message: "Category updated successfully",
      category: category.toSafeObject(),
    });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Update Category API Error]:", error);

    if (error.code === 11000) {
      return jsonError("A category with this name already exists", 409);
    }

    return jsonError(error.message || "Failed to update category", 500);
  }
}

/**
 * DELETE /api/categories/[id]
 * Protected: Admin only. Permanently removes a category.
 */
export async function DELETE(request, { params }) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }
    if (!hasPermission(authResult.user, "categories.delete")) {
      return jsonError("Forbidden: Category deletion permission required.", 403);
    }

    const { id } = await params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return jsonError("A valid category ID is required", 400);
    }

    const category = await findCategoryByIdentifier({ _id: id });
    if (!category) {
      return jsonError("Category not found", 404);
    }

    await deleteCategoryById(category._id);

    revalidateCategoryPaths();
    await invalidateCache(CACHE_NS.categories);

    return jsonSuccess({
      message: `Category "${category.name}" has been removed`,
      deletedId: category._id.toString(),
    });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Delete Category API Error]:", error);
    return jsonError("Failed to delete category", 500);
  }
}
