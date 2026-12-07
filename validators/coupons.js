import { DISCOUNT_TYPE } from "@/models/Coupon";

export function validateCreateCoupon(body) {
  if (!body) return "Request body is required";

  const {
    code,
    discountType,
    discountValue,
    minOrderAmount,
    maxDiscount,
    usageLimit,
    perUserLimit,
    startDate,
    expiryDate,
  } = body;

  if (!code || typeof code !== "string" || !/^[A-Z0-9_-]{3,32}$/i.test(code.trim())) {
    return "Coupon code must be 3–32 alphanumeric characters (letters, numbers, _ or -)";
  }

  if (!discountType || !Object.values(DISCOUNT_TYPE).includes(discountType)) {
    return `Discount type must be one of: ${Object.values(DISCOUNT_TYPE).join(", ")}`;
  }

  if (discountType !== DISCOUNT_TYPE.FREE_SHIPPING) {
    const val = Number(discountValue);
    if (Number.isNaN(val) || val <= 0) {
      return "Discount value must be a positive number";
    }
    if (discountType === DISCOUNT_TYPE.PERCENTAGE || discountType === DISCOUNT_TYPE.FIRST_ORDER) {
      if (val > 100) return "Percentage discount cannot exceed 100%";
    }
  }

  if (minOrderAmount !== undefined && minOrderAmount !== null) {
    const min = Number(minOrderAmount);
    if (Number.isNaN(min) || min < 0) return "Minimum order amount must be a non-negative number";
  }

  if (maxDiscount !== undefined && maxDiscount !== null) {
    const max = Number(maxDiscount);
    if (Number.isNaN(max) || max <= 0) return "Maximum discount must be a positive number";
  }

  if (usageLimit !== undefined && usageLimit !== null) {
    const ul = Number(usageLimit);
    if (!Number.isInteger(ul) || ul < 1) return "Usage limit must be a positive integer";
  }

  if (perUserLimit !== undefined && perUserLimit !== null) {
    const pl = Number(perUserLimit);
    if (!Number.isInteger(pl) || pl < 1) return "Per-user limit must be a positive integer";
  }

  if (startDate && isNaN(new Date(startDate).getTime())) {
    return "Invalid start date";
  }

  if (expiryDate && isNaN(new Date(expiryDate).getTime())) {
    return "Invalid expiry date";
  }

  if (startDate && expiryDate && new Date(startDate) >= new Date(expiryDate)) {
    return "Expiry date must be after start date";
  }

  return null;
}

export function validateUpdateCoupon(body) {
  if (!body) return "Request body is required";

  const { discountType, discountValue, minOrderAmount, maxDiscount, usageLimit, perUserLimit, startDate, expiryDate } = body;

  if (discountType && !Object.values(DISCOUNT_TYPE).includes(discountType)) {
    return `Discount type must be one of: ${Object.values(DISCOUNT_TYPE).join(", ")}`;
  }

  if (discountValue !== undefined) {
    const val = Number(discountValue);
    if (Number.isNaN(val) || val < 0) return "Discount value must be a non-negative number";
    const type = discountType || body.discountType;
    if ((type === DISCOUNT_TYPE.PERCENTAGE || type === DISCOUNT_TYPE.FIRST_ORDER) && val > 100) {
      return "Percentage discount cannot exceed 100%";
    }
  }

  if (minOrderAmount !== undefined && minOrderAmount !== null) {
    const min = Number(minOrderAmount);
    if (Number.isNaN(min) || min < 0) return "Minimum order amount must be a non-negative number";
  }

  if (maxDiscount !== undefined && maxDiscount !== null) {
    const max = Number(maxDiscount);
    if (Number.isNaN(max) || max <= 0) return "Maximum discount must be a positive number";
  }

  if (usageLimit !== undefined && usageLimit !== null) {
    const ul = Number(usageLimit);
    if (!Number.isInteger(ul) || ul < 1) return "Usage limit must be a positive integer";
  }

  if (perUserLimit !== undefined && perUserLimit !== null) {
    const pl = Number(perUserLimit);
    if (!Number.isInteger(pl) || pl < 1) return "Per-user limit must be a positive integer";
  }

  if (startDate && isNaN(new Date(startDate).getTime())) return "Invalid start date";
  if (expiryDate && isNaN(new Date(expiryDate).getTime())) return "Invalid expiry date";

  if (startDate && expiryDate && new Date(startDate) >= new Date(expiryDate)) {
    return "Expiry date must be after start date";
  }

  return null;
}

export function validateCouponValidateInput(body) {
  if (!body) return "Request body is required";
  if (!body.code || typeof body.code !== "string" || !body.code.trim()) {
    return "Coupon code is required";
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return "Cart items are required";
  }
  return null;
}
