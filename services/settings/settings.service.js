import connectDB from "@/lib/db";
import Setting, { SETTING_KEYS } from "@/models/Setting";
import {
  DEFAULT_PRODUCT_DISPLAY_LIMIT,
  normalizeProductDisplayLimit,
} from "@/constants/merchandising";

/**
 * Reads the storefront product display limit.
 * Returns an allowed integer (10/20/30/50) or "all".
 */
export async function getProductDisplayLimit() {
  await connectDB();
  const doc = await Setting.findOne({ key: SETTING_KEYS.MERCHANDISING })
    .select("productDisplayLimit")
    .lean();

  const normalized = normalizeProductDisplayLimit(doc?.productDisplayLimit);
  return normalized ?? DEFAULT_PRODUCT_DISPLAY_LIMIT;
}

/**
 * Persists the storefront product display limit.
 * Throws when the provided value is not an allowed option.
 */
export async function setProductDisplayLimit(value) {
  await connectDB();
  const normalized = normalizeProductDisplayLimit(value);
  if (normalized === null) {
    throw new Error("Display limit must be Top 10, 20, 30, 50, or All Products");
  }

  const doc = await Setting.findOneAndUpdate(
    { key: SETTING_KEYS.MERCHANDISING },
    {
      $set: { productDisplayLimit: normalized },
      $setOnInsert: { key: SETTING_KEYS.MERCHANDISING },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();

  return doc?.productDisplayLimit ?? normalized;
}
