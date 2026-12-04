const configuredLowStockThreshold = Number(
  process.env.NEXT_PUBLIC_LOW_STOCK_THRESHOLD ?? "5",
);

if (
  !Number.isSafeInteger(configuredLowStockThreshold) ||
  configuredLowStockThreshold < 0
) {
  throw new Error(
    "NEXT_PUBLIC_LOW_STOCK_THRESHOLD must be a non-negative integer",
  );
}

export const LOW_STOCK_THRESHOLD = configuredLowStockThreshold;

function normalizeOption(value) {
  return String(value || "Standard").trim().toLowerCase();
}

export function getProductStockStatus(stock, threshold = LOW_STOCK_THRESHOLD) {
  const quantity = Math.max(0, Number(stock) || 0);
  if (quantity === 0) return "out-of-stock";
  return quantity <= threshold ? "low-stock" : "in-stock";
}

export function findProductVariant(variants, size, color) {
  if (!Array.isArray(variants)) return null;

  return (
    variants.find(
      (variant) =>
        normalizeOption(variant.size) === normalizeOption(size) &&
        normalizeOption(variant.color) === normalizeOption(color),
    ) || null
  );
}

export function getAvailableProductStock(product, size, color) {
  if (Array.isArray(product?.variants) && product.variants.length > 0) {
    const variant = findProductVariant(product.variants, size, color);
    return variant ? Math.max(0, Number(variant.stock) || 0) : 0;
  }

  if (product?.stock === undefined || product.stock === null) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.max(0, Number(product?.stock) || 0);
}

export function getFirstAvailableProductVariant(product) {
  return product?.variants?.find((variant) => Number(variant.stock) > 0) || null;
}
