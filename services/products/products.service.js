import connectDB from "@/lib/db";
import Product from "@/models/Product";
import { LOW_STOCK_THRESHOLD } from "@/utils/product-inventory";

export async function queryProducts(query, sort, skip, limit) {
  await connectDB();
  return Promise.all([
    Product.find(query).sort(sort).skip(skip).limit(limit).lean(),
    Product.countDocuments(query),
  ]);
}

export async function queryProductCounts() {
  await connectDB();
  const [total, active, draft, archived, lowStock] = await Promise.all([
    Product.countDocuments({}),
    Product.countDocuments({ status: "active" }),
    Product.countDocuments({ status: "draft" }),
    Product.countDocuments({ status: "archived" }),
    Product.countDocuments({
      stock: { $gt: 0, $lte: LOW_STOCK_THRESHOLD },
      status: { $ne: "archived" },
    }),
  ]);

  return { total, active, draft, archived, lowStock };
}

export async function findProductByIdentifier(query) {
  await connectDB();
  return Product.findOne(query);
}

export async function findProductBySKU(SKU, excludeId) {
  await connectDB();
  return Product.findOne({
    SKU,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();
}

export async function createProduct(productData) {
  await connectDB();
  return Product.create(productData);
}

/**
 * Returns the "_id" list of the customer-facing product pool:
 * active products with available stock, ordered by the saved merchandising
 * position and capped by the admin display limit ("all" disables the cap).
 * Out-of-stock products are excluded before the limit is applied.
 */
export async function queryPublicProductPoolIds(displayLimit) {
  await connectDB();
  let cursor = Product.find({ status: "active", stock: { $gt: 0 } })
    .sort({ sortOrder: 1, createdAt: -1 })
    .select("_id");

  if (displayLimit && displayLimit !== "all") {
    cursor = cursor.limit(displayLimit);
  }

  const docs = await cursor.lean();
  return docs.map((doc) => doc._id);
}

/**
 * Returns the current highest merchandising position so newly created
 * products can be appended to the end of the customer-facing order.
 */
export async function queryMaxSortOrder() {
  await connectDB();
  const doc = await Product.findOne({ sortOrder: { $ne: null } })
    .sort({ sortOrder: -1 })
    .select("sortOrder")
    .lean();
  return Number.isFinite(doc?.sortOrder) ? doc.sortOrder : 0;
}

/**
 * Persists a full merchandising arrangement by assigning each product the
 * position (0-based index) it occupies in the provided ordered ID list.
 */
export async function applyProductOrder(orderedIds) {
  await connectDB();
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return { modifiedCount: 0 };
  }

  const operations = orderedIds.map((id, index) => ({
    updateOne: {
      filter: { _id: id },
      update: { $set: { sortOrder: index } },
    },
  }));

  return Product.bulkWrite(operations, { ordered: true });
}

export async function saveProduct(product) {
  await connectDB();
  return product.save();
}

export async function deleteProductById(productId) {
  await connectDB();
  return Product.deleteOne({ _id: productId });
}
