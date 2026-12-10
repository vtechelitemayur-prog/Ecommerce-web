/**
 * Mayur Poshak - Category Seeding CLI Script
 * Reads the existing categories from data/products.js and upserts them into MongoDB
 * so they become editable/visible through the admin Category Management page.
 * Run via: node --env-file=.env.local scripts/seed-categories.js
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

  const { default: Category } = await import("../models/Category.js");
  const { slugify } = await import("../models/Product.js");
  const { categories: staticCategories } = await import("../data/products.js");

  console.log(`Found ${staticCategories.length} static categories to seed/sync...\n`);

  for (const [index, c] of staticCategories.entries()) {
    const slug = slugify(c.name) || `category-${Date.now()}`;

    const categoryDoc = {
      name: c.name,
      slug,
      image: {
        url: c.image,
        publicId: null,
        alt: c.name,
      },
      isActive: true,
      // Preserve the original display order from the static list.
      sortOrder: index + 1,
    };

    const updated = await Category.findOneAndUpdate(
      { name: c.name },
      { $set: categoryDoc },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    console.log(`✓ Seeded category: ${updated.name} (slug: ${updated.slug}, active: ${updated.isActive})`);
  }

  const total = await Category.countDocuments({});
  console.log(`\nAll categories seeded successfully! Total categories in DB: ${total}`);
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
