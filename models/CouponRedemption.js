import mongoose from "mongoose";

export const REDEMPTION_STATUS = Object.freeze({
  RESERVED: "reserved",
  REDEEMED: "redeemed",
  RELEASED: "released",
});

const CouponRedemptionSchema = new mongoose.Schema(
  {
    couponId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Coupon",
      required: true,
      index: true,
    },
    couponCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    // Authenticated customer — null for guests
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    // Soft identifier for guests (shipping email, lowercased)
    guestIdentifier: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      index: true,
    },
    discountAmount: {
      type: Number,
      required: true,
      min: [0, "Discount amount cannot be negative"],
    },
    shippingDiscount: {
      type: Number,
      default: 0,
      min: [0, "Shipping discount cannot be negative"],
    },
    status: {
      type: String,
      enum: Object.values(REDEMPTION_STATUS),
      default: REDEMPTION_STATUS.RESERVED,
      index: true,
    },
    reservedAt: {
      type: Date,
      default: Date.now,
    },
    redeemedAt: {
      type: Date,
      default: null,
    },
    releasedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate active reservations for the same order + coupon
CouponRedemptionSchema.index(
  { orderId: 1, couponId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      orderId: { $type: "objectId" },
      status: { $in: [REDEMPTION_STATUS.RESERVED, REDEMPTION_STATUS.REDEEMED] },
    },
  }
);

// Efficient per-user usage lookups
CouponRedemptionSchema.index({ couponId: 1, customerId: 1, status: 1 });
CouponRedemptionSchema.index({ couponId: 1, guestIdentifier: 1, status: 1 });
CouponRedemptionSchema.index({ createdAt: -1 });

export default mongoose.models.CouponRedemption ||
  mongoose.model("CouponRedemption", CouponRedemptionSchema);
