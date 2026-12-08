import assert from "node:assert/strict";
import test from "node:test";
import {
  validateNewProductInput,
  validateProductPatch,
} from "../validators/products.js";
import {
  normalizeProductDisplayLimit,
  PRODUCT_DISPLAY_LIMIT_OPTIONS,
} from "../constants/merchandising.js";

const validProduct = {
  name: "Linen Shirt",
  description: "A lightweight linen shirt.",
  category: "Tops",
  price: 89,
  images: [{ url: "https://example.com/linen-shirt.webp" }],
  SKU: "MP-LINEN-01",
};

test("product creation requires a non-empty master SKU", () => {
  assert.equal(validateNewProductInput(validProduct), null);
  assert.equal(
    validateNewProductInput({ ...validProduct, SKU: "" }),
    "Master SKU is required",
  );
  assert.equal(
    validateNewProductInput({ ...validProduct, SKU: "   " }),
    "Master SKU is required",
  );
  assert.equal(
    validateNewProductInput({ ...validProduct, SKU: 123 }),
    "Master SKU is required",
  );
  const { SKU, ...withoutSku } = validProduct;
  assert.equal(validateNewProductInput(withoutSku), "Master SKU is required");
});

test("product edits validate stock and protect fields from malformed updates", () => {
  assert.equal(validateProductPatch({ isFeatured: true }), null);
  assert.equal(validateProductPatch({ stock: 5 }), null);
  assert.notEqual(validateProductPatch({ stock: 1.5 }), null);
  assert.notEqual(validateProductPatch({ stock: null }), null);
  assert.notEqual(
    validateProductPatch({
      variants: [{ size: "M", color: "Olive", stock: -1 }],
    }),
    null,
  );
  assert.notEqual(validateProductPatch({ status: "available" }), null);
});

test("merchandising badges accept booleans and reject malformed values", () => {
  assert.equal(validateProductPatch({ isBestSeller: true }), null);
  assert.equal(validateProductPatch({ isBestSeller: false }), null);
  assert.equal(validateProductPatch({ isFeatured: false }), null);
  assert.equal(validateProductPatch({ isNewArrival: false }), null);
  assert.notEqual(validateProductPatch({ isBestSeller: "yes" }), null);
  assert.notEqual(validateProductPatch({ isBestSeller: 1 }), null);
  assert.notEqual(validateProductPatch({ isNewArrival: null }), null);
});

test("sortOrder is not editable through the product patch API", () => {
  assert.notEqual(validateProductPatch({ sortOrder: 3 }), null);
});

test("display limit normalizes to allowed option or all", () => {
  assert.equal(normalizeProductDisplayLimit(10), 10);
  assert.equal(normalizeProductDisplayLimit("20"), 20);
  assert.equal(normalizeProductDisplayLimit("all"), "all");
  assert.equal(normalizeProductDisplayLimit("ALL"), "all");
  assert.equal(normalizeProductDisplayLimit(undefined), "all");
  assert.equal(normalizeProductDisplayLimit(""), "all");
  assert.equal(normalizeProductDisplayLimit(15), null);
  assert.equal(normalizeProductDisplayLimit("many"), null);
});

test("display limit options expose string values matching the API contract", () => {
  assert.deepEqual(
    PRODUCT_DISPLAY_LIMIT_OPTIONS.map((option) => option.value),
    ["10", "20", "30", "50", "all"],
  );
});
