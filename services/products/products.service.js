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

export async function saveProduct(product) {
  await connectDB();
  return product.save();
}

export async function deleteProductById(productId) {
  await connectDB();
  return Product.deleteOne({ _id: productId });
}
