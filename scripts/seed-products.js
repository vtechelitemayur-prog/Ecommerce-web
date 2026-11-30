/**
 * Mayur Poshak - Product Seeding CLI Script
 * Reads existing 12 products from data/products.js and upserts them into MongoDB
 * Run via: node --env-file=.env.local scripts/seed-products.js
 */

import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error("Error: MONGODB_URI is not set in environment");
  process.exit(1);
}

async function main() {
  console.log(`Connecting to MongoDB at: ${MONGODB_URI}...`);
  await mongoose.connect(MONGODB_URI);
  console.log("Connected successfully.");

  const { default: Product, slugify } = await import("../models/Product.js");
  const { products: staticProducts } = await import("../data/products.js");

  console.log(`Found ${staticProducts.length} static products to seed/sync...\n`);

  for (const p of staticProducts) {
    const slug = slugify(p.name);
    const categoryPrefix = p.category.slice(0, 3).toUpperCase();
    const sku = `MP-${categoryPrefix}-${String(p.id).padStart(2, "0")}`;

    // Format images
    const rawImages = p.images && p.images.length > 0 ? p.images : [p.image];
    const formattedImages = rawImages.map((url) => ({
      url,
      alt: p.name,
    }));

    // Generate variant inventory
    const variants = [];
    const sizes = p.sizes && p.sizes.length > 0 ? p.sizes : ["Standard"];
    const colors = p.colors && p.colors.length > 0 ? p.colors : ["Standard"];

    sizes.forEach((s) => {
      colors.forEach((c) => {
        variants.push({
          size: s,
          color: c,
          sku: `${sku}-${s}-${c.slice(0, 3).toUpperCase()}`,
          stock: Math.floor(10 + Math.random() * 15), // 10-25 units per variant
        });
      });
    });

    const totalStock = variants.reduce((acc, v) => acc + v.stock, 0);

    const productDoc = {
      name: p.name,
      slug,
      description: p.description,
      shortDescription: `Crafted for modern gentlemen with sustainable luxury fabrics.`,
      category: p.category,
      brand: "Mayur Poshak",
      price: p.price,
      originalPrice: p.originalPrice || null,
      images: formattedImages,
      sizes,
      colors,
      SKU: sku,
      stock: totalStock,
      variants,
      status: "active",
      isFeatured: !!p.featured,
      isNewArrival: p.id > 6,
      rating: p.rating || 4.8,
      reviews: p.reviews || 45,
      tags: p.tags || [p.category.toLowerCase()],
    };

    const updated = await Product.findOneAndUpdate(
      { slug },
      { $set: productDoc },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    console.log(`✓ Seeded product: ${updated.name} (SKU: ${updated.SKU}, Stock: ${updated.stock})`);
  }

  console.log("\nAll products seeded successfully!");
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
