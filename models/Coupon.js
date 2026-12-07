  import mongoose from "mongoose";

  export const DISCOUNT_TYPE = Object.freeze({
    PERCENTAGE: "percentage",
    FIXED: "fixed",
    FREE_SHIPPING: "free_shipping",
    FIRST_ORDER: "first_order",
  });

  const CouponSchema = new mongoose.Schema(
    {
      code: {
        type: String,
        required: [true, "Coupon code is required"],
        unique: true,
        uppercase: true,
        trim: true,
        match: [/^[A-Z0-9_-]{3,32}$/, "Coupon code must be 3–32 uppercase alphanumeric characters"],
        index: true,
      },
      description: {
        type: String,
        trim: true,
        default: "",
        maxlength: [300, "Description cannot exceed 300 characters"],
      },
      discountType: {
        type: String,
        enum: {
          values: Object.values(DISCOUNT_TYPE),
          message: "{VALUE} is not a valid discount type",
        },
        required: [true, "Discount type is required"],
      },
      discountValue: {
        type: Number,
        required: [true, "Discount value is required"],
        min: [0, "Discount value cannot be negative"],
        validate: {
          validator: function (v) {
            if (this.discountType === DISCOUNT_TYPE.PERCENTAGE) {
              return v > 0 && v <= 100;
            }
            if (
              this.discountType === DISCOUNT_TYPE.FIXED ||
              this.discountType === DISCOUNT_TYPE.FIRST_ORDER
            ) {
              return v > 0;
            }
            // free_shipping: value is irrelevant, set to 0
            return v >= 0;
          },
          message: "Invalid discount value for the selected discount type",
        },
      },
      isActive: {
        type: Boolean,
        default: true,
        index: true,
      },

      // Discount configuration
      minOrderAmount: {
        type: Number,
        default: 0,
        min: [0, "Minimum order amount cannot be negative"],
      },
      maxDiscount: {
        type: Number,
        default: null,
        min: [0, "Maximum discount cannot be negative"],
      },
      applicableProducts: {
        type: [mongoose.Schema.Types.ObjectId],
        ref: "Product",
        default: [],
      },
      applicableCategories: {
        type: [String],
        default: [],
      },

      // Validity
      startDate: {
        type: Date,
        default: null,
      },
      expiryDate: {
        type: Date,
        default: null,
        index: true,
      },

      // Usage configuration
      usageLimit: {
        type: Number,
        default: null, // null = unlimited
        min: [1, "Usage limit must be at least 1"],
      },
      usedCount: {
        type: Number,
        default: 0,
        min: [0, "Used count cannot be negative"],
      },
      // Tracks active (not yet confirmed) reservations for concurrency control
      reservedCount: {
        type: Number,
        default: 0,
        min: [0, "Reserved count cannot be negative"],
      },
      perUserLimit: {
        type: Number,
        default: null, // null = unlimited per user
        min: [1, "Per-user limit must be at least 1"],
      },
      firstOrderOnly: {
        type: Boolean,
        default: false,
      },

      // Public visibility — controls whether this coupon appears in the storefront promotional banner
      isPublic: {
        type: Boolean,
        default: false,
        index: true,
      },

      // Audit
      createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },
    {
      timestamps: true,
      toJSON: { virtuals: true },
      toObject: { virtuals: true },
    }
  );

  // Virtual: remaining available uses (accounts for both redeemed and reserved)
  CouponSchema.virtual("remainingUses").get(function () {
    if (this.usageLimit === null) return null;
    return Math.max(0, this.usageLimit - this.usedCount - this.reservedCount);
  });

  // Virtual: computed status label
  CouponSchema.virtual("status").get(function () {
    const now = new Date();
    if (!this.isActive) return "inactive";
    if (this.expiryDate && this.expiryDate < now) return "expired";
    if (this.startDate && this.startDate > now) return "scheduled";
    if (this.usageLimit !== null && this.usedCount >= this.usageLimit) return "exhausted";
    return "active";
  });

  // Schema-level cross-field validation
  CouponSchema.pre("validate", function () {
    if (this.startDate && this.expiryDate && this.startDate >= this.expiryDate) {
      this.invalidate("expiryDate", "Expiry date must be after start date");
    }
    if (
      this.usageLimit !== null &&
      this.usedCount > this.usageLimit
    ) {
      this.invalidate("usageLimit", "Usage limit cannot be less than the number of already redeemed uses");
    }
    // free_shipping coupons don't need a meaningful discountValue
    if (this.discountType === DISCOUNT_TYPE.FREE_SHIPPING) {
      this.discountValue = 0;
    }
  });

  CouponSchema.index({ isActive: 1, expiryDate: 1 });
  CouponSchema.index({ createdAt: -1 });

  export default mongoose.models.Coupon || mongoose.model("Coupon", CouponSchema);
