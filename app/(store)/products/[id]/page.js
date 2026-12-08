import { Suspense } from "react";
import mongoose from "mongoose";
import { connection } from "next/server";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import { products as staticProducts } from "@/data/products";
import { serializeProduct, serializeProducts } from "@/utils/serialize";
import ProductDetailClient from "./ProductDetailClient";
import { notFound } from "next/navigation";
import { ProductDetailSkeleton } from "@/components/ui";

export function generateStaticParams() {
  return staticProducts.map((product) => ({
    id: String(product.id),
  }));
}

async function ProductDetailContent({ params }) {
  const { id } = await params;
  await connection();

  let product = null;
  let dbProduct = null;

  try {
    await connectDB();
    const isMongoId = mongoose.Types.ObjectId.isValid(id);
    dbProduct = await Product.findOne(
      isMongoId ? { $or: [{ _id: id }, { slug: id }] } : { slug: id },
    ).lean();

    if (dbProduct) {
      // REQUIREMENT 4: When Admin changes a product status to Draft or Archived,
      // hide it from public product listing and product detail pages.
      if (dbProduct.status !== "active") {
        notFound();
      }

      product = serializeProduct(dbProduct);
    }
  } catch (err) {
    if (err?.digest === "NEXT_PRERENDER_INTERRUPTED") throw err;
    // If DB is offline or in build environment, fallback seamlessly
  }

  // Fallback to static catalog by numeric ID or slug match ONLY if not in DB
  if (!product && !dbProduct) {
    const numericId = parseInt(id, 10);
    const foundStatic = staticProducts.find(
      (p) => p.id === numericId || p.slug === id,
    );
    if (foundStatic) {
      product = serializeProduct(foundStatic);
    }
  }

  if (!product) {
    notFound();
  }

  // Fetch live active related products in the same category from MongoDB
  let relatedProducts = [];
  try {
    const isMongoId = mongoose.Types.ObjectId.isValid(
      product._id || product.id,
    );
    const relatedQuery = {
      category: product.category,
      status: "active",
      stock: { $gt: 0 },
      ...(isMongoId ? { _id: { $ne: product._id || product.id } } : {}),
    };
    const rawRelated = await Product.find(relatedQuery)
      .sort({ sortOrder: 1, createdAt: -1 })
      .limit(4)
      .lean();
    if (rawRelated && rawRelated.length > 0) {
      relatedProducts = serializeProducts(rawRelated);
    }
  } catch (err) {}

  return (
    <ProductDetailClient product={product} relatedProducts={relatedProducts} />
  );
}

export default function ProductDetailPage({ params }) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
