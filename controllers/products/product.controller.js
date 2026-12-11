  import { NextResponse } from "next/server";
  import { revalidatePath } from "next/cache";
  import mongoose from "mongoose";
  import { slugify } from "@/models/Product";
  import Order, { ORDER_STATUS } from "@/models/Order";
  import {
    deleteProductById,
    findProductByIdentifier,
    findProductBySKU,
    saveProduct,
  } from "@/services/products/products.service";
  import { authenticateRequest, hasPermission } from "@/middleware/auth";
  import { jsonError, jsonSuccess } from "@/lib/api-response";
  import { CACHE_NS, invalidateCache } from "@/lib/cache";
  import { validateProductPatch } from "@/validators/products";
  import { findProductVariant } from "@/utils/product-inventory";

  /**
   * GET /api/products/[id]
   * Fetches a single product by MongoDB ObjectId or Slug.
   * Public can access active products; Admin can access any status.
   */
  export async function GET(request, { params }) {
    try {
      const { id } = await params;
      if (!id) return jsonError("Product ID or slug is required", 400);

      const isMongoId = mongoose.Types.ObjectId.isValid(id);
      const query = isMongoId ? { $or: [{ _id: id }, { slug: id }] } : { slug: id };

      const product = await findProductByIdentifier(query);

      if (!product) {
        return jsonError("Product not found", 404);
      }

      // If product is not active, require admin authentication
      if (product.status !== "active") {
        const authResult = await authenticateRequest(request);
        if (
          authResult.authenticated &&
          authResult.user.role === "admin" &&
          !hasPermission(authResult.user, "products.view")
        ) {
          return jsonError("Forbidden: Product viewing permission required.", 403);
        }
        if (
          !authResult.authenticated ||
          !hasPermission(authResult.user, "products.view")
        ) {
          return jsonError("Product not found", 404);
        }
      }

      return NextResponse.json(
        {
          success: true,
          product: product.toSafeObject(),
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
      console.error("[Get Single Product API Error]:", error);
      return jsonError("Failed to fetch product", 500);
    }
  }

  /**
   * PUT /api/products/[id]
   * Protected: Admin only. Updates product details, prices, images, and inventory.
   */
  export async function PUT(request, { params }) {
    try {
      const authResult = await authenticateRequest(request);
      if (!authResult.authenticated) {
        return jsonError(authResult.error, authResult.status);
      }

      if (!hasPermission(authResult.user, "products.edit")) {
        return jsonError("Forbidden: Product editing permission required.", 403);
      }

      const { id } = await params;
      if (!id) return jsonError("Product identifier is required", 400);

      const isMongoId = mongoose.Types.ObjectId.isValid(id);
      const product = await findProductByIdentifier(
        isMongoId ? { _id: id } : { slug: id },
      );

      if (!product) {
        return jsonError("Product not found", 404);
      }

      const body = await request.json().catch(() => null);
      const validationError = validateProductPatch(body);
      if (validationError) return jsonError(validationError, 400);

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

      // Apply updates
      if (name !== undefined) product.name = name.trim();
      if (description !== undefined) product.description = description.trim();
      if (shortDescription !== undefined) product.shortDescription = shortDescription?.trim() || "";
      if (category !== undefined) product.category = category.trim();
      if (brand !== undefined) product.brand = brand.trim();

      if (price !== undefined) {
        const parsedPrice = Number(price);
        if (isNaN(parsedPrice) || parsedPrice < 0) {
          return jsonError("Invalid price value", 400);
        }
        product.price = parsedPrice;
      }

      if (originalPrice !== undefined) {
        product.originalPrice =
          originalPrice === null || originalPrice === ""
            ? null
            : Number(originalPrice);
      }

      if (images !== undefined) {
        const formattedImages = Array.isArray(images)
          ? images
              .map((img) => {
                if (typeof img === "string") return { url: img.trim() };
                if (img && img.url) return { url: img.url.trim(), publicId: img.publicId, alt: img.alt || product.name };
                return null;
              })
              .filter(Boolean)
          : [];

        if (formattedImages.length === 0) {
          return jsonError("At least one product image is required", 400);
        }
        product.images = formattedImages;
      }

      if (sizes !== undefined) {
        product.sizes = Array.isArray(sizes) ? sizes.map((s) => s.trim()).filter(Boolean) : [];
      }

      if (colors !== undefined) {
        product.colors = Array.isArray(colors) ? colors.map((c) => c.trim()).filter(Boolean) : [];
      }

      if (SKU !== undefined) {
        if (typeof SKU !== "string" || !SKU.trim()) {
          return jsonError("Master SKU is required", 400);
        }
        const trimmedSKU = SKU.trim().toUpperCase();
        if (trimmedSKU && trimmedSKU !== product.SKU) {
          const skuExists = await findProductBySKU(trimmedSKU, product._id);
          if (skuExists) {
            return jsonError(`SKU "${trimmedSKU}" is already in use by another product`, 409);
          }
        }
        product.SKU = trimmedSKU;
      }

      if (variants !== undefined) {
        const formattedVariants = Array.isArray(variants)
          ? variants.map((v) => {
              const size = v.size?.trim() || "Standard";
              const color = v.color?.trim() || "Standard";
              const existingVariant =
                (v._id && product.variants.id(v._id)) ||
                findProductVariant(product.variants, size, color);

              return {
                ...(existingVariant ? { _id: existingVariant._id } : {}),
                size,
                color,
                sku: v.sku?.trim()?.toUpperCase() || "",
                stock: Number(v.stock),
              };
            })
          : [];

        if (formattedVariants.length > 0) {
          const reservedOrders = await Order.find({
            inventoryDeducted: true,
            orderStatus: {
              $in: [
                ORDER_STATUS.PENDING,
                ORDER_STATUS.CONFIRMED,
                ORDER_STATUS.PROCESSING,
                ORDER_STATUS.SHIPPED,
              ],
            },
            "items.product": product._id,
          })
            .select("items")
            .lean();
          const reservedItems = reservedOrders
            .flatMap((order) => order.items)
            .filter(
              (item) => item.product.toString() === product._id.toString(),
            );
          const removesReservedVariant = reservedItems.some(
            (item) =>
              !formattedVariants.some(
                (variant) =>
                  (item.variantId &&
                    variant._id?.toString() === item.variantId.toString()) ||
                  findProductVariant(
                    [variant],
                    item.size,
                    item.color,
                  ),
              ),
          );
          if (removesReservedVariant) {
            return jsonError(
              "Cannot remove a product variant while an active order has reserved it",
              409,
            );
          }
        }

        product.variants = formattedVariants;
      }

      if (product.variants && product.variants.length > 0) {
        product.stock = product.variants.reduce((sum, v) => sum + v.stock, 0);
      } else if (stock !== undefined) {
        product.stock = Math.max(0, parseInt(stock, 10) || 0);
      }

      if (status !== undefined) product.status = status;
      if (isFeatured !== undefined) product.isFeatured = !!isFeatured;
      if (isNewArrival !== undefined) product.isNewArrival = !!isNewArrival;
      if (isBestSeller !== undefined) product.isBestSeller = !!isBestSeller;
      if (tags !== undefined) {
        product.tags = Array.isArray(tags) ? tags.map((t) => t.trim()).filter(Boolean) : [];
      }

      // Slug update
      if (customSlug && customSlug !== product.slug) {
        const newSlug = slugify(customSlug);
        if (!newSlug) {
          return jsonError("Product slug must contain letters or numbers", 400);
        }
        const slugExists = await findProductByIdentifier({
          slug: newSlug,
          _id: { $ne: product._id },
        });
        if (slugExists) {
          return jsonError("This URL slug is already taken", 409);
        }
        product.slug = newSlug;
      }

      await saveProduct(product);

      // Revalidate customer storefront cache immediately
      try {
        revalidatePath("/");
        revalidatePath("/products");
        revalidatePath(`/products/${product.slug}`);
        revalidatePath(`/products/${product._id}`);
        revalidatePath("/admin/products");
      } catch (revalErr) {
        console.warn("Revalidation warning on product update:", revalErr);
      }
      await invalidateCache(CACHE_NS.products);

      return jsonSuccess({
        message: "Product updated successfully",
        product: product.toSafeObject(),
      });
    } catch (error) {
      if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
      console.error("[Update Product API Error]:", error);

      if (error.code === 11000) {
        const field = Object.keys(error.keyPattern || {})[0] || "field";
        return jsonError(`A product with this ${field} already exists`, 409);
      }

      return jsonError(error.message || "Failed to update product", 500);
    }
  }

  /**
   * DELETE /api/products/[id]
   * Protected: Admin only. Deletes a product safely.
   */
  export async function DELETE(request, { params }) {
    try {
      const authResult = await authenticateRequest(request);
      if (!authResult.authenticated) {
        return jsonError(authResult.error, authResult.status);
      }

      if (!hasPermission(authResult.user, "products.delete")) {
        return jsonError("Forbidden: Product deletion permission required.", 403);
      }

      const { id } = await params;
      if (!id) return jsonError("Product ID is required", 400);

      const isMongoId = mongoose.Types.ObjectId.isValid(id);
      const product = await findProductByIdentifier(
        isMongoId ? { _id: id } : { slug: id },
      );

      if (!product) {
        return jsonError("Product not found", 404);
      }

      const hasActiveInventoryReservation = await Order.exists({
        inventoryDeducted: true,
        orderStatus: {
          $in: [
            ORDER_STATUS.PENDING,
            ORDER_STATUS.CONFIRMED,
            ORDER_STATUS.PROCESSING,
            ORDER_STATUS.SHIPPED,
          ],
        },
        "items.product": product._id,
      });
      if (hasActiveInventoryReservation) {
        return jsonError(
          "Cannot delete a product while an active order has reserved its inventory",
          409,
        );
      }

      await deleteProductById(product._id);

      // Revalidate customer storefront cache immediately
      try {
        revalidatePath("/");
        revalidatePath("/products");
        revalidatePath(`/products/${product.slug}`);
        revalidatePath(`/products/${product._id}`);
        revalidatePath("/admin/products");
      } catch (revalErr) {
        console.warn("Revalidation warning on product deletion:", revalErr);
      }
      await invalidateCache(CACHE_NS.products);

      return jsonSuccess({
        message: `Product "${product.name}" has been permanently removed`,
        deletedId: product._id.toString(),
      });
    } catch (error) {
      if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
      console.error("[Delete Product API Error]:", error);
      return jsonError("Failed to delete product", 500);
    }
  }
