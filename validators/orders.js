import { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } from "../models/Order.js";

const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/;
const phoneRegex = /^[0-9+\s-]{8,20}$/;

export function validateCheckoutInput(body) {
  if (!body) return "Invalid JSON request body";

  const { items, address, paymentMethod = PAYMENT_METHOD.STRIPE } = body;

  if (
    typeof body.checkoutRequestId !== "string" ||
    !/^[a-zA-Z0-9._:-]{16,128}$/.test(body.checkoutRequestId.trim())
  ) {
    return "A valid checkout request ID is required";
  }

  if (body.couponCode !== undefined && body.couponCode !== null && body.couponCode !== "") {
    if (typeof body.couponCode !== "string" || body.couponCode.trim().length > 64) {
      return "Invalid coupon code format";
    }
  }

  if (!Array.isArray(items) || items.length === 0) {
    return "Cart items cannot be empty";
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.productId && !item.id && !item._id) {
      return `Item at index ${i} is missing product ID`;
    }
    const qty = Number(item.quantity);
    if (!qty || qty < 1 || !Number.isInteger(qty)) {
      return `Item at index ${i} has an invalid quantity (must be positive integer)`;
    }
  }

  if (!address || typeof address !== "object") {
    return "Shipping address information is required";
  }

  const { fullName, email, phone, streetAddress, city, postalCode } = address;

  if (!fullName || typeof fullName !== "string" || fullName.trim().length < 2) {
    return "Full name is required (minimum 2 characters)";
  }

  if (!email || typeof email !== "string" || !emailRegex.test(email.trim().toLowerCase())) {
    return "Please provide a valid email address";
  }

  if (!phone || typeof phone !== "string" || !phoneRegex.test(phone.trim())) {
    return "Please provide a valid phone number";
  }

  if (!streetAddress || typeof streetAddress !== "string" || streetAddress.trim().length < 3) {
    return "Street address is required (minimum 3 characters)";
  }

  if (!city || typeof city !== "string" || city.trim().length < 2) {
    return "City is required (minimum 2 characters)";
  }

  if (!postalCode || typeof postalCode !== "string" || postalCode.trim().length < 2) {
    return "Postal code is required";
  }

  if (paymentMethod && !Object.values(PAYMENT_METHOD).includes(paymentMethod)) {
    return `Invalid payment method: ${paymentMethod}`;
  }

  return null;
}

export function validateCancelOrderInput(body) {
  if (!body) return null; // reason is optional
  if (body.reason && typeof body.reason !== "string") {
    return "Cancellation reason must be a string";
  }
  if (body.reason && body.reason.trim().length > 300) {
    return "Cancellation reason cannot exceed 300 characters";
  }
  return null;
}

export function validateAdminStatusUpdate(body) {
  if (!body) return "Request body is required";
  const { status, note } = body;

  if (!status || !Object.values(ORDER_STATUS).includes(status)) {
    return `Valid order status is required: ${Object.values(ORDER_STATUS).join(", ")}`;
  }

  if (note && typeof note !== "string") {
    return "Status note must be a string";
  }

  return null;
}

export function validateAdminRefund(body) {
  if (!body) return "Request body is required";
  const { amount, reason } = body;

  if (amount !== undefined && amount !== null) {
    const num = Number(amount);
    if (Number.isNaN(num) || num <= 0) {
      return "Refund amount must be a positive number";
    }
  }

  if (reason && typeof reason !== "string") {
    return "Refund reason must be a string";
  }

  if (reason && reason.trim().length > 300) {
    return "Refund reason cannot exceed 300 characters";
  }

  return null;
}

export function validateAdminOrdersQuery({ startDate, endDate } = {}) {
  let parsedStart = null;
  let parsedEnd = null;

  if (startDate) {
    parsedStart = new Date(startDate);
    if (Number.isNaN(parsedStart.getTime())) {
      return "Invalid start date filter";
    }
  }

  if (endDate) {
    parsedEnd = new Date(endDate);
    if (Number.isNaN(parsedEnd.getTime())) {
      return "Invalid end date filter";
    }
  }

  if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
    return "Start date cannot be later than end date";
  }

  return null;
}
