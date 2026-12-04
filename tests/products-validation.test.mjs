import assert from "node:assert/strict";
import test from "node:test";
import {
  validateNewProductInput,
  validateProductPatch,
} from "../validators/products.js";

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
