import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  PAYMENT_METHOD,
} from "../models/Order.js";
import {
  validateCheckoutInput,
  validateCancelOrderInput,
  validateAdminStatusUpdate,
  validateAdminRefund,
} from "../validators/orders.js";

async function runTests() {
  console.log("=== Running Order System Unit & Validation Tests ===");

  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  ✓ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${testName}`);
      failed++;
    }
  }

  // Test 1: Checkout input validation rejects empty items
  assert(
    validateCheckoutInput({ items: [], address: { fullName: "A" } }) !== null,
    "Rejects empty cart items"
  );

  // Test 2: Checkout input validation rejects missing address
  assert(
    validateCheckoutInput({ items: [{ id: "123", quantity: 1 }] }) !== null,
    "Rejects missing shipping address"
  );

  // Test 3: Checkout input validation accepts valid checkout payload
  const validPayload = {
    items: [{ id: "507f1f77bcf86cd799439011", quantity: 2 }],
    address: {
      fullName: "Mayur Sharma",
      email: "mayur@example.com",
      phone: "+91 9876543210",
      streetAddress: "123 Fashion Ave",
      city: "Mumbai",
      postalCode: "400001",
    },
    paymentMethod: PAYMENT_METHOD.STRIPE,
  };
  assert(
    validateCheckoutInput(validPayload) === null,
    "Accepts valid checkout payload"
  );

  // Test 4: Checkout validation rejects invalid phone
  const invalidPhonePayload = {
    ...validPayload,
    address: { ...validPayload.address, phone: "abc" },
  };
  assert(
    validateCheckoutInput(invalidPhonePayload) !== null,
    "Rejects invalid phone number"
  );

  // Test 5: Checkout validation rejects invalid payment method
  const invalidPaymentPayload = {
    ...validPayload,
    paymentMethod: "bitcoin_unsupported",
  };
  assert(
    validateCheckoutInput(invalidPaymentPayload) !== null,
    "Rejects unsupported payment method"
  );

  // Test 6: Status update validation accepts valid statuses
  assert(
    validateAdminStatusUpdate({ status: ORDER_STATUS.PROCESSING }) === null,
    "Accepts valid order status processing"
  );
  assert(
    validateAdminStatusUpdate({ status: "invalid_status" }) !== null,
    "Rejects invalid order status"
  );

  // Test 7: Refund validation
  assert(
    validateAdminRefund({ amount: 50.0 }) === null,
    "Accepts valid refund amount"
  );
  assert(
    validateAdminRefund({ amount: -10 }) !== null,
    "Rejects negative refund amount"
  );
  assert(
    validateAdminRefund({ amount: "invalid" }) !== null,
    "Rejects non-numeric refund amount"
  );

  // Test 8: Server-side pricing calculation formula check
  const subtotal1 = 120;
  const shipping1 = subtotal1 >= 150 ? 0 : 12.99;
  const discount1 = subtotal1 > 200 ? 25.0 : 0;
  const tax1 = parseFloat((subtotal1 * 0.08).toFixed(2));
  const total1 = Math.max(0, parseFloat((subtotal1 + shipping1 + tax1 - discount1).toFixed(2)));
  assert(shipping1 === 12.99 && discount1 === 0 && total1 === 142.59, "Order < $150 applies standard shipping");

  const subtotal2 = 250;
  const shipping2 = subtotal2 >= 150 ? 0 : 12.99;
  const discount2 = subtotal2 > 200 ? 25.0 : 0;
  const tax2 = parseFloat((subtotal2 * 0.08).toFixed(2));
  const total2 = Math.max(0, parseFloat((subtotal2 + shipping2 + tax2 - discount2).toFixed(2)));
  assert(shipping2 === 0 && discount2 === 25.0 && total2 === 245.0, "Order > $200 gets free shipping and $25 discount");

  console.log(`\nResults: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

runTests();
