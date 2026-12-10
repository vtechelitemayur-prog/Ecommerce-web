import connectDB from "@/lib/db";
import Category from "@/models/Category";

/**
 * Lists categories with an optional query and sort order.
 * Default order is the admin-managed merchandising position.
 */
export async function queryCategories(query = {}, sort = { sortOrder: 1, name: 1 }) {
  await connectDB();
  return Category.find(query).sort(sort).lean();
} 

export async function queryCategoryCounts() {
  await connectDB();
  const [total, active, inactive] = await Promise.all([
    Category.countDocuments({}),
    Category.countDocuments({ isActive: true }),
    Category.countDocuments({ isActive: false }),
  ]);

  return { total, active, inactive };
}

export async function findCategoryByIdentifier(query) {
  await connectDB();
  return Category.findOne(query);
}

export async function findCategoryByName(name, excludeId) {
  await connectDB();
  return Category.findOne({
    name,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();
}

export async function createCategory(categoryData) {
  await connectDB();
  return Category.create(categoryData);
}

export async function saveCategory(category) {
  await connectDB();
  return category.save();
} 

export async function deleteCategoryById(categoryId) {
  await connectDB();
  return Category.deleteOne({ _id: categoryId });
}

/**
 * Returns the current highest merchandising position so newly created
 * categories can be appended to the end of the storefront order.
 */
export async function queryMaxCategorySortOrder() {
  await connectDB();
  const doc = await Category.findOne({ sortOrder: { $ne: null } })
    .sort({ sortOrder: -1 })
    .select("sortOrder")
    .lean();
  return Number.isFinite(doc?.sortOrder) ? doc.sortOrder : 0;
}
