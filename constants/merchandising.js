// constants/merchandising.js
// Shared, framework-agnostic merchandising constants used by both server
// services (settings persistence, product queries) and admin client UI.

export const SETTING_KEYS = Object.freeze({
  MERCHANDISING: "merchandising",
});

// Allowed number of products customers can see in the storefront listing.
// A value of "all" disables the display limit.
export const PRODUCT_DISPLAY_LIMIT_VALUES = Object.freeze([10, 20, 30, 50, "all"]);

export const DEFAULT_PRODUCT_DISPLAY_LIMIT = "all";

export const PRODUCT_DISPLAY_LIMIT_OPTIONS = Object.freeze([
  { value: "10", label: "Top 10" },
  { value: "20", label: "Top 20" },
  { value: "30", label: "Top 30" },
  { value: "50", label: "Top 50" },
  { value: "all", label: "All Products" },
]);

/**
 * Normalizes a raw display-limit value into either an allowed integer or "all".
 * Returns the default ("all") when the value is empty/undefined, and null when
 * the value is present but not an allowed option.
 */
export function normalizeProductDisplayLimit(value) {
  if (value === null || value === undefined) {
    return DEFAULT_PRODUCT_DISPLAY_LIMIT;
  }

  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    if (!trimmed) return DEFAULT_PRODUCT_DISPLAY_LIMIT;
    if (trimmed === "all") return "all";
    const parsed = Number(trimmed);
    if (Number.isSafeInteger(parsed) && PRODUCT_DISPLAY_LIMIT_VALUES.includes(parsed)) {
      return parsed;
    }
    return null;
  }

  if (typeof value === "number" && PRODUCT_DISPLAY_LIMIT_VALUES.includes(value)) {
    return value;
  }

  return null;
}
