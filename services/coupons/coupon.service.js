import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Coupon, { DISCOUNT_TYPE } from "@/models/Coupon";
import CouponRedemption, { REDEMPTION_STATUS } from "@/models/CouponRedemption";
import Order, { PAYMENT_STATUS } from "@/models/Order";

function couponError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function normalizeCouponCode(code) {
  return typeof code === "string" ? code.trim().toUpperCase() : "";
}

// ─── Finders ────────────────────────────────────────────────────────────────

export async function findActiveCoupon(code) {
  await connectDB();
  const normalized = normalizeCouponCode(code);
  if (!normalized) return null;
  return Coupon.findOne({ code: normalized });
}

// ─── Validation helpers ──────────────────────────────────────────────────────

export function validateCouponDates(coupon) {
  const now = new Date();
  if (coupon.startDate && coupon.startDate > now) {
    throw couponError("This coupon is not yet active");
  }
  if (coupon.expiryDate && coupon.expiryDate < now) {
    throw couponError("This coupon has expired");
  }
}

export function validateCouponActive(coupon) {
  if (!coupon.isActive) {
    throw couponError("This coupon is not active");
  }
}

export function validateMinOrder(coupon, eligibleSubtotal) {
  if (coupon.minOrderAmount > 0 && eligibleSubtotal < coupon.minOrderAmount) {
    throw couponError(
      `A minimum order of $${coupon.minOrderAmount.toFixed(2)} is required for this coupon`,
    );
  }
}

export async function validateTotalUsageLimit(coupon) {
  if (coupon.usageLimit === null) return; // unlimited
  // Re-fetch with fresh counts to avoid stale reads
  const fresh = await Coupon.findById(coupon._id).lean();
  const consumed = (fresh.usedCount || 0) + (fresh.reservedCount || 0);
  if (consumed >= fresh.usageLimit) {
    throw couponError("This coupon has reached its usage limit");
  }
}

export async function validatePerUserUsage(
  coupon,
  customerId,
  guestIdentifier,
) {
  if (!coupon.perUserLimit) return;

  const filter = {
    couponId: coupon._id,
    status: { $in: [REDEMPTION_STATUS.RESERVED, REDEMPTION_STATUS.REDEEMED] },
  };

  if (customerId) {
    filter.customerId = customerId;
  } else if (guestIdentifier) {
    filter.guestIdentifier = guestIdentifier.toLowerCase();
  } else {
    return; // cannot enforce without identifier
  }

  const count = await CouponRedemption.countDocuments(filter);
  if (count >= coupon.perUserLimit) {
    throw couponError(
      "You have already used this coupon the maximum number of times",
    );
  }
}

export async function validateFirstOrderEligibility(coupon, customerId) {
  if (!coupon.firstOrderOnly) return;

  if (!customerId) {
    throw couponError(
      "This coupon is only available to registered customers on their first order",
    );
  }

  const previousOrder = await Order.findOne({
    user: customerId,
    paymentStatus: PAYMENT_STATUS.PAID,
  }).lean();

  if (previousOrder) {
    throw couponError("This coupon is only valid on your first order");
  }
}

// ─── Eligible subtotal calculation ──────────────────────────────────────────

/**
 * Returns the portion of the subtotal eligible for the coupon discount.
 * If the coupon has product/category restrictions, only matching items count.
 * items: [{ product (ObjectId|string), price, quantity, subtotal, category? }]
 */
export function calculateEligibleSubtotal(coupon, items) {
  const hasProductRestriction =
    Array.isArray(coupon.applicableProducts) &&
    coupon.applicableProducts.length > 0;
  const hasCategoryRestriction =
    Array.isArray(coupon.applicableCategories) &&
    coupon.applicableCategories.length > 0;

  if (!hasProductRestriction && !hasCategoryRestriction) {
    return items.reduce((sum, item) => sum + item.subtotal, 0);
  }

  const productIds = hasProductRestriction
    ? coupon.applicableProducts.map((id) => id.toString())
    : [];
  const categories = hasCategoryRestriction
    ? coupon.applicableCategories.map((c) => c.toLowerCase())
    : [];

  let eligible = 0;
  for (const item of items) {
    const itemProductId = item.product?.toString() || "";
    const itemCategory = (item.category || "").toLowerCase();

    const matchesProduct =
      hasProductRestriction && productIds.includes(itemProductId);
    const matchesCategory =
      hasCategoryRestriction && categories.includes(itemCategory);

    if (matchesProduct || matchesCategory) {
      eligible += item.subtotal;
    }
  }

  return parseFloat(eligible.toFixed(2));
}

// ─── Discount calculation ────────────────────────────────────────────────────

/**
 * Returns { discountAmount, shippingDiscount }
 * Never exceeds eligibleSubtotal or shippingFee.
 */
export function calculateDiscount(coupon, eligibleSubtotal, shippingFee = 0) {
  let discountAmount = 0;
  let shippingDiscount = 0;

  switch (coupon.discountType) {
    case DISCOUNT_TYPE.PERCENTAGE:
    case DISCOUNT_TYPE.FIRST_ORDER: {
      const raw = parseFloat(
        ((coupon.discountValue / 100) * eligibleSubtotal).toFixed(2),
      );
      const capped =
        coupon.maxDiscount !== null ? Math.min(raw, coupon.maxDiscount) : raw;
      discountAmount = Math.min(capped, eligibleSubtotal);
      break;
    }
    case DISCOUNT_TYPE.FIXED: {
      discountAmount = Math.min(coupon.discountValue, eligibleSubtotal);
      break;
    }
    case DISCOUNT_TYPE.FREE_SHIPPING: {
      shippingDiscount = shippingFee;
      break;
    }
    default:
      break;
  }

  return {
    discountAmount: parseFloat(discountAmount.toFixed(2)),
    shippingDiscount: parseFloat(shippingDiscount.toFixed(2)),
  };
}

// ─── Full coupon validation (used by validate API and checkout) ──────────────

/**
 * Validates a coupon against the current cart and returns discount details.
 * Does NOT reserve — call reserveCoupon separately after order creation.
 *
 * @param {object} params
 * @param {string} params.code
 * @param {Array}  params.items  — server-verified items with { product, price, quantity, subtotal, category }
 * @param {number} params.shippingFee
 * @param {string|null} params.customerId
 * @param {string|null} params.guestIdentifier  — shipping email for guests
 * @returns {{ coupon, discountAmount, shippingDiscount, eligibleSubtotal }}
 */
export async function validateCoupon({
  code,
  items,
  shippingFee = 0,
  customerId = null,
  guestIdentifier = null,
}) {
  await connectDB();

  const normalized = normalizeCouponCode(code);
  if (!normalized) throw couponError("Coupon code is required");

  const coupon = await Coupon.findOne({ code: normalized });
  if (!coupon) throw couponError("Invalid coupon code", 404);

  validateCouponActive(coupon);
  validateCouponDates(coupon);
  await validateTotalUsageLimit(coupon);
  await validatePerUserUsage(coupon, customerId, guestIdentifier);
  await validateFirstOrderEligibility(coupon, customerId);

  const eligibleSubtotal = calculateEligibleSubtotal(coupon, items);

  if (eligibleSubtotal === 0) {
    throw couponError(
      "This coupon is not applicable to the items in your cart",
    );
  }

  validateMinOrder(coupon, eligibleSubtotal);

  const { discountAmount, shippingDiscount } = calculateDiscount(
    coupon,
    eligibleSubtotal,
    shippingFee,
  );

  return { coupon, discountAmount, shippingDiscount, eligibleSubtotal };
}

// ─── Reservation ─────────────────────────────────────────────────────────────

/**
 * Atomically reserves one usage slot.
 * Creates a CouponRedemption record with status=reserved.
 * Safe against concurrent requests — uses atomic $inc with limit check.
 */
export async function reserveCoupon({
  couponId,
  couponCode,
  orderId,
  customerId,
  guestIdentifier,
  discountAmount,
  shippingDiscount,
}) {
  await connectDB();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Atomically increment reservedCount only if limit not exceeded
      const coupon = await Coupon.findById(couponId).session(session);
      if (!coupon) throw couponError("Coupon not found", 404);

      if (coupon.usageLimit !== null) {
        const consumed = coupon.usedCount + coupon.reservedCount;
        if (consumed >= coupon.usageLimit) {
          throw couponError("This coupon has reached its usage limit");
        }
        await Coupon.updateOne(
          {
            _id: couponId,
            $expr: {
              $lt: [{ $add: ["$usedCount", "$reservedCount"] }, "$usageLimit"],
            },
          },
          { $inc: { reservedCount: 1 } },
          { session },
        );
        // Verify the increment actually happened
        const updated = await Coupon.findById(couponId).session(session);
        if (updated.usedCount + updated.reservedCount > updated.usageLimit) {
          // Roll back by decrementing
          await Coupon.updateOne(
            { _id: couponId },
            { $inc: { reservedCount: -1 } },
            { session },
          );
          throw couponError("This coupon has reached its usage limit");
        }
      }

      // Upsert redemption record — prevents duplicate reservations for same order
      await CouponRedemption.findOneAndUpdate(
        { orderId, couponId },
        {
          $setOnInsert: {
            couponId,
            couponCode: normalizeCouponCode(couponCode),
            customerId: customerId || null,
            guestIdentifier: guestIdentifier
              ? guestIdentifier.toLowerCase()
              : null,
            orderId,
            discountAmount,
            shippingDiscount: shippingDiscount || 0,
            status: REDEMPTION_STATUS.RESERVED,
            reservedAt: new Date(),
          },
        },
        { upsert: true, new: true, session, setDefaultsOnInsert: true },
      );
    });
  } finally {
    await session.endSession();
  }
}

// ─── Redemption (on successful payment) ─────────────────────────────────────

export async function redeemCoupon(orderId, transactionSession) {
  const redemption = await CouponRedemption.findOneAndUpdate(
    { orderId, status: REDEMPTION_STATUS.RESERVED },
    { $set: { status: REDEMPTION_STATUS.REDEEMED, redeemedAt: new Date() } },
    { new: true, session: transactionSession },
  );

  if (!redemption) return; // already redeemed or no coupon on this order

  // Move reservedCount → usedCount atomically
  await Coupon.updateOne(
    { _id: redemption.couponId },
    { $inc: { usedCount: 1, reservedCount: -1 } },
    { session: transactionSession },
  );
}

// ─── Release (on payment failure / session expiry) ───────────────────────────

export async function releaseCouponReservation(orderId, transactionSession) {
  await connectDB();
  const updateOpts = transactionSession
    ? { new: true, session: transactionSession }
    : { new: true };
  const couponOpts = transactionSession ? { session: transactionSession } : {};

  const redemption = await CouponRedemption.findOneAndUpdate(
    { orderId, status: REDEMPTION_STATUS.RESERVED },
    { $set: { status: REDEMPTION_STATUS.RELEASED, releasedAt: new Date() } },
    updateOpts,
  );

  if (!redemption) return;

  await Coupon.updateOne(
    { _id: redemption.couponId },
    { $inc: { reservedCount: -1 } },
    couponOpts,
  );
}

// ─── Admin CRUD ──────────────────────────────────────────────────────────────

export async function createCoupon(data, adminUserId) {
  await connectDB();
  const coupon = await Coupon.create({
    ...data,
    code: normalizeCouponCode(data.code),
    createdBy: adminUserId,
    usedCount: 0,
    reservedCount: 0,
  });
  return coupon;
}

export async function updateCoupon(couponId, data) {
  await connectDB();
  const coupon = await Coupon.findById(couponId);
  if (!coupon) throw couponError("Coupon not found", 404);

  // Prevent reducing usageLimit below already consumed uses
  if (data.usageLimit !== undefined && data.usageLimit !== null) {
    const consumed = coupon.usedCount + coupon.reservedCount;
    if (data.usageLimit < consumed) {
      throw couponError(
        `Usage limit cannot be less than the number of already consumed uses (${consumed})`,
      );
    }
  }

  // Prevent changing code (would break historical records)
  delete data.code;
  delete data.usedCount;
  delete data.reservedCount;
  delete data.createdBy;

  Object.assign(coupon, data);
  await coupon.save();
  return coupon;
}

export async function deleteCoupon(couponId) {
  await connectDB();
  const coupon = await Coupon.findById(couponId);
  if (!coupon) throw couponError("Coupon not found", 404);

  if (coupon.usedCount > 0) {
    // Soft-delete: deactivate instead of hard delete to preserve history
    coupon.isActive = false;
    await coupon.save();
    return { archived: true };
  }

  await Coupon.deleteOne({ _id: couponId });
  return { deleted: true };
}

export async function getAdminCoupons({
  page = 1,
  limit = 20,
  search = "",
  status = "",
  discountType = "",
  sort = "newest",
} = {}) {
  await connectDB();

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const now = new Date();
  const query = {};

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [
      { code: new RegExp(escaped, "i") },
      { description: new RegExp(escaped, "i") },
    ];
  }

  if (discountType && Object.values(DISCOUNT_TYPE).includes(discountType)) {
    query.discountType = discountType;
  }

  if (status === "active") {
    query.isActive = true;
    query.$and = [
      { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ expiryDate: null }, { expiryDate: { $gte: now } }] },
    ];
  } else if (status === "inactive") {
    query.isActive = false;
  } else if (status === "expired") {
    query.expiryDate = { $lt: now };
  } else if (status === "scheduled") {
    query.isActive = true;
    query.startDate = { $gt: now };
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    expiry: { expiryDate: 1 },
  };
  const sortQuery = sortMap[sort] || { createdAt: -1 };

  const skip = (safePage - 1) * safeLimit;
  const [total, coupons] = await Promise.all([
    Coupon.countDocuments(query),
    Coupon.find(query)
      .sort(sortQuery)
      .skip(skip)
      .limit(safeLimit)
      .lean({ virtuals: true }),
  ]);

  return {
    coupons,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit) || 1,
    },
  };
}

export async function getCouponById(couponId) {
  await connectDB();
  const isObjectId = mongoose.Types.ObjectId.isValid(couponId);
  const query = isObjectId
    ? { _id: couponId }
    : { code: normalizeCouponCode(couponId) };
  return Coupon.findOne(query).lean({ virtuals: true });
}

export async function getRedemptions({
  page = 1,
  limit = 20,
  couponCode = "",
  status = "",
  startDate = "",
  endDate = "",
} = {}) {
  await connectDB();

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const query = {};

  if (couponCode && couponCode.trim()) {
    const coupon = await Coupon.findOne({
      code: normalizeCouponCode(couponCode),
    }).lean();
    if (coupon) query.couponId = coupon._id;
    else query.couponId = null; // no results
  }

  if (status && Object.values(REDEMPTION_STATUS).includes(status)) {
    query.status = status;
  }

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      query.createdAt.$lte = end;
    }
  }

  const skip = (safePage - 1) * safeLimit;
  const [total, redemptions] = await Promise.all([
    CouponRedemption.countDocuments(query),
    CouponRedemption.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate("customerId", "name email")
      .populate("orderId", "orderNumber totalAmount")
      .lean(),
  ]);

  return {
    redemptions,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit) || 1,
    },
  };
}

export async function getCouponAnalytics({ days = 30 } = {}) {
  await connectDB();

  const allowedRanges = [7, 30, 90];
  const requestedDays = Number(days);
  const reportDays = allowedRanges.includes(requestedDays) ? requestedDays : 30;
  const now = new Date();
  const since = new Date(now.getTime() - reportDays * 24 * 60 * 60 * 1000);

  // Load each collection once; the small analytics dataset is calculated below in JavaScript.
  const [coupons, redemptions] = await Promise.all([
    Coupon.find({}).lean(),
    CouponRedemption.find({}).lean(),
  ]);

  const couponCounts = {
    total: coupons.length,
    active: 0,
    inactive: 0,
    expired: 0,
    scheduled: 0,
    exhausted: 0,
  };

  // Match the status precedence used by the Coupon schema's status virtual.
  coupons.forEach((coupon) => {
    const startDate = coupon.startDate ? new Date(coupon.startDate) : null;
    const expiryDate = coupon.expiryDate ? new Date(coupon.expiryDate) : null;
    const hasValidStartDate = startDate && !Number.isNaN(startDate.getTime());
    const hasValidExpiryDate =
      expiryDate && !Number.isNaN(expiryDate.getTime());

    if (!coupon.isActive) {
      couponCounts.inactive += 1;
    } else if (hasValidExpiryDate && expiryDate < now) {
      couponCounts.expired += 1;
    } else if (hasValidStartDate && startDate > now) {
      couponCounts.scheduled += 1;
    } else if (
      coupon.usageLimit !== null &&
      coupon.usageLimit !== undefined &&
      (Number(coupon.usedCount) || 0) >= Number(coupon.usageLimit)
    ) {
      couponCounts.exhausted += 1;
    } else {
      couponCounts.active += 1;
    }
  });

  const redemptionCounts = {
    redeemed: 0,
    reserved: 0,
    released: 0,
    totalDiscount: 0,
  };
  const dailyUsageByDate = {};
  const couponUsageByCode = {};

  // Count every redemption status, but only successful redemptions contribute discounts and rankings.
  redemptions.forEach((redemption) => {
    if (redemption.status === REDEMPTION_STATUS.RESERVED) {
      redemptionCounts.reserved += 1;
    } else if (redemption.status === REDEMPTION_STATUS.RELEASED) {
      redemptionCounts.released += 1;
    } else if (redemption.status === REDEMPTION_STATUS.REDEEMED) {
      redemptionCounts.redeemed += 1;

      const itemDiscount = Number(redemption.discountAmount);
      const shippingDiscount = Number(redemption.shippingDiscount);
      const safeItemDiscount = Number.isFinite(itemDiscount) ? itemDiscount : 0;
      const safeShippingDiscount = Number.isFinite(shippingDiscount)
        ? shippingDiscount
        : 0;
      const totalDiscount = safeItemDiscount + safeShippingDiscount;
      redemptionCounts.totalDiscount += totalDiscount;

      const couponCode =
        String(redemption.couponCode || "UNKNOWN")
          .trim()
          .toUpperCase() || "UNKNOWN";

      if (!couponUsageByCode[couponCode]) {
        couponUsageByCode[couponCode] = {
          _id: couponCode,
          count: 0,
          totalDiscount: 0,
        };
      }
      couponUsageByCode[couponCode].count += 1;
      couponUsageByCode[couponCode].totalDiscount += totalDiscount;

      // Use the successful payment date for the selected time range and daily chart.
      const redeemedAt = redemption.redeemedAt
        ? new Date(redemption.redeemedAt)
        : null;
      if (
        redeemedAt &&
        !Number.isNaN(redeemedAt.getTime()) &&
        redeemedAt >= since &&
        redeemedAt <= now
      ) {
        const dateKey = redeemedAt.toISOString().slice(0, 10);
        if (!dailyUsageByDate[dateKey]) {
          dailyUsageByDate[dateKey] = {
            _id: dateKey,
            count: 0,
            discount: 0,
          };
        }
        dailyUsageByDate[dateKey].count += 1;
        dailyUsageByDate[dateKey].discount += totalDiscount;
      }
    }
  });

  const usageOverTime = Object.values(dailyUsageByDate)
    .map((day) => ({
      ...day,
      discount: Number(day.discount.toFixed(2)),
    }))
    .sort((firstDay, secondDay) => firstDay._id.localeCompare(secondDay._id));

  const couponUsage = Object.values(couponUsageByCode);
  const topCoupons = couponUsage
    .map((coupon) => ({ _id: coupon._id, count: coupon.count }))
    .sort(
      (firstCoupon, secondCoupon) =>
        secondCoupon.count - firstCoupon.count ||
        firstCoupon._id.localeCompare(secondCoupon._id),
    )
    .slice(0, 10);
  const discountByCoupon = couponUsage
    .map((coupon) => ({
      _id: coupon._id,
      totalDiscount: Number(coupon.totalDiscount.toFixed(2)),
      count: coupon.count,
    }))
    .sort(
      (firstCoupon, secondCoupon) =>
        secondCoupon.totalDiscount - firstCoupon.totalDiscount ||
        firstCoupon._id.localeCompare(secondCoupon._id),
    )
    .slice(0, 10);

  return {
    coupons: couponCounts,
    redemptions: {
      ...redemptionCounts,
      totalDiscount: Number(redemptionCounts.totalDiscount.toFixed(2)),
    },
    usageOverTime,
    topCoupons,
    discountByCoupon,
  };
}
