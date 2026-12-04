import assert from "node:assert/strict";
import test from "node:test";
import {
  validateLoginInput,
  validateRegistrationInput,
} from "../validators/auth.js";
import { getSafeRedirectPath } from "../utils/safe-redirect.js";
import {
  findProductVariant,
  getAvailableProductStock,
  getFirstAvailableProductVariant,
  getProductStockStatus,
} from "../utils/product-inventory.js";
import { validateCheckoutInput } from "../validators/orders.js";

test("checkout requires a stable idempotency key", () => {
  const checkout = {
    checkoutRequestId: "550e8400-e29b-41d4-a716-446655440000",
    items: [{ productId: "product-1", quantity: 1 }],
    address: {
      fullName: "Shopper Name",
      email: "shopper@example.com",
      phone: "1234567890",
      streetAddress: "123 Main Street",
      city: "Los Angeles",
      postalCode: "90001",
    },
  };

  assert.equal(validateCheckoutInput(checkout), null);
  assert.equal(
    validateCheckoutInput({ ...checkout, checkoutRequestId: undefined }),
    "A valid checkout request ID is required",
  );
});

test("customer login validates credentials and restricts portal values", () => {
  assert.equal(validateLoginInput({ email: "shopper@example.com", password: "pass123" }), null);
  assert.notEqual(validateLoginInput({ email: 123, password: "pass123" }), null);
  assert.notEqual(
    validateLoginInput({
      email: "shopper@example.com",
      password: "pass123",
      portal: "unknown",
    }),
    null,
  );
});

test("registration validation matches customer account field limits", () => {
  assert.equal(
    validateRegistrationInput({
      name: "Shopper Name",
      email: "shopper@example.com",
      password: "pass123",
    }),
    null,
  );
  assert.notEqual(
    validateRegistrationInput({
      name: "A".repeat(61),
      email: "shopper@example.com",
      password: "pass123",
    }),
    null,
  );
});

test("login return paths allow local routes and reject external destinations", () => {
  assert.equal(getSafeRedirectPath("/checkout?step=shipping"), "/checkout?step=shipping");
  assert.equal(getSafeRedirectPath("//example.com"), "/");
  assert.equal(getSafeRedirectPath("https://example.com"), "/");
  assert.equal(getSafeRedirectPath("/\\\\example.com"), "/");
});

test("variant stock lookup never falls back to aggregate product stock", () => {
  const product = {
    stock: 9,
    variants: [
      { size: "S", color: "Olive", stock: 0 },
      { size: "M", color: "Olive", stock: 4 },
    ],
  };

  assert.equal(getAvailableProductStock(product, "m", "olive"), 4);
  assert.equal(getAvailableProductStock(product, "L", "Olive"), 0);
  assert.equal(findProductVariant(product.variants, "S", "OLIVE").stock, 0);
  assert.deepEqual(getFirstAvailableProductVariant(product), product.variants[1]);
  assert.equal(getAvailableProductStock({}), Number.POSITIVE_INFINITY);
});

test("inventory status respects the configurable low-stock threshold", () => {
  assert.equal(getProductStockStatus(0, 3), "out-of-stock");
  assert.equal(getProductStockStatus(3, 3), "low-stock");
  assert.equal(getProductStockStatus(4, 3), "in-stock");
});
