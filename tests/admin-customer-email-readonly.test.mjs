import assert from "node:assert/strict";
import test from "node:test";
import { validateCustomerPatch } from "../validators/rbac.js";

test("customer updates accept name changes but reject email changes", () => {
  assert.equal(validateCustomerPatch({ name: "Updated Customer" }), null);
  assert.notEqual(validateCustomerPatch({ email: "new@example.com" }), null);
  assert.notEqual(
    validateCustomerPatch({
      name: "Updated Customer",
      email: "new@example.com",
    }),
    null,
  );
});
