import assert from "node:assert/strict";
import test from "node:test";
import { validateNewProductInput } from "../validators/products.js";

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
