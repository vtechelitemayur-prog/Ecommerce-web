import assert from "node:assert/strict";
import test from "node:test";
import {
  canOrderBeCancelled,
  canOrderBeRefunded,
  formatOrderCurrency,
  formatOrderDate,
  getAllowedNextStatuses,
  getRemainingRefundableAmount,
} from "../lib/order-status.js";
import {
  validateAdminOrdersQuery,
  validateAdminRefund,
  validateAdminStatusUpdate,
  validateCancelOrderInput,
} from "../validators/orders.js";
import { BUILT_IN_ROLES } from "../constants/permissions.js";
import { userHasAdminPermission } from "../lib/admin-permissions.js";

test("status transition guard blocks invalid backwards and terminal transitions", () => {
  assert.deepEqual(getAllowedNextStatuses("pending"), ["confirmed", "cancelled"]);
  assert.deepEqual(getAllowedNextStatuses("confirmed"), [
    "processing",
    "shipped",
    "cancelled",
  ]);
  assert.deepEqual(getAllowedNextStatuses("processing"), ["shipped", "cancelled"]);
  assert.deepEqual(getAllowedNextStatuses("shipped"), [
    "delivered",
    "cancelled",
    "returned",
  ]);
  assert.deepEqual(getAllowedNextStatuses("delivered"), ["returned"]);
  assert.deepEqual(getAllowedNextStatuses("cancelled"), []);
  assert.deepEqual(getAllowedNextStatuses("returned"), []);
});

test("cancellation and refund eligibility checks respect state and balance", () => {
  assert.equal(
    canOrderBeCancelled({ orderStatus: "pending", paymentStatus: "pending" }),
    true
  );
  assert.equal(
    canOrderBeCancelled({ orderStatus: "shipped", paymentStatus: "paid" }),
    true
  );
  assert.equal(
    canOrderBeCancelled({ orderStatus: "delivered", paymentStatus: "paid" }),
    false
  );
  assert.equal(
    canOrderBeCancelled({ orderStatus: "cancelled", paymentStatus: "refunded" }),
    false
  );

  const paidOrder = {
    totalAmount: 150,
    paymentStatus: "paid",
    refund: { amount: 0 },
  };
  assert.equal(canOrderBeRefunded(paidOrder), true);
  assert.equal(getRemainingRefundableAmount(paidOrder), 150);

  const partialOrder = {
    totalAmount: 150,
    paymentStatus: "partially_refunded",
    refund: { amount: 45.5 },
  };
  assert.equal(canOrderBeRefunded(partialOrder), true);
  assert.equal(getRemainingRefundableAmount(partialOrder), 104.5);

  const fullyRefunded = {
    totalAmount: 150,
    paymentStatus: "refunded",
    refund: { amount: 150 },
  };
  assert.equal(canOrderBeRefunded(fullyRefunded), false);
  assert.equal(getRemainingRefundableAmount(fullyRefunded), 0);

  assert.equal(
    canOrderBeRefunded({ totalAmount: 100, paymentStatus: "pending" }),
    false
  );
  assert.equal(
    canOrderBeRefunded({ totalAmount: 100, paymentStatus: "failed" }),
    false
  );
});

test("date range and order validators reject malformed inputs", () => {
  assert.equal(
    validateAdminOrdersQuery({ startDate: "2026-01-01", endDate: "2026-01-10" }),
    null
  );
  assert.equal(
    validateAdminOrdersQuery({ startDate: "2026-02-10", endDate: "2026-01-01" }),
    "Start date cannot be later than end date"
  );
  assert.equal(
    validateAdminOrdersQuery({ startDate: "not-a-date" }),
    "Invalid start date filter"
  );
  assert.equal(
    validateAdminOrdersQuery({ endDate: "bad-date" }),
    "Invalid end date filter"
  );

  assert.equal(validateAdminStatusUpdate({ status: "shipped", note: "OK" }), null);
  assert.notEqual(validateAdminStatusUpdate({ status: "bogus" }), null);
  assert.equal(validateAdminRefund({ amount: 25, reason: "Damaged" }), null);
  assert.notEqual(validateAdminRefund({ amount: 0 }), null);
  assert.equal(validateCancelOrderInput({ reason: "Out of stock" }), null);
});

test("currency and date formatting handle edge cases gracefully", () => {
  assert.equal(formatOrderCurrency(189.5, "usd"), "$189.50");
  assert.match(formatOrderCurrency(1200, "inr"), /1,200\.00/);
  assert.equal(formatOrderCurrency(null, "invalid_curr"), "$0.00");
  assert.equal(formatOrderDate(null), "N/A");
  assert.equal(formatOrderDate("not-a-date"), "N/A");
  assert.notEqual(formatOrderDate("2026-11-15T10:30:00.000Z"), "N/A");
});

test("RBAC order permissions enforce view, update, cancel, and refund separation", () => {
  const orderManager = BUILT_IN_ROLES.find((r) => r.systemKey === "order_manager");
  const supportStaff = BUILT_IN_ROLES.find((r) => r.systemKey === "support_staff");
  const productManager = BUILT_IN_ROLES.find((r) => r.systemKey === "product_manager");

  const omUser = { role: "admin", isSuperAdmin: false, permissions: orderManager.permissions };
  const ssUser = { role: "admin", isSuperAdmin: false, permissions: supportStaff.permissions };
  const pmUser = { role: "admin", isSuperAdmin: false, permissions: productManager.permissions };

  assert.equal(userHasAdminPermission(omUser, "orders.view"), true);
  assert.equal(userHasAdminPermission(omUser, "orders.update"), true);
  assert.equal(userHasAdminPermission(omUser, "orders.cancel"), true);
  assert.equal(userHasAdminPermission(omUser, "orders.refund"), false);

  assert.equal(userHasAdminPermission(ssUser, "orders.view"), true);
  assert.equal(userHasAdminPermission(ssUser, "orders.update"), false);
  assert.equal(userHasAdminPermission(ssUser, "orders.cancel"), false);

  assert.equal(userHasAdminPermission(pmUser, "orders.view"), false);
});
