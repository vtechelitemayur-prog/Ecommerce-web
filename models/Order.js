import mongoose from "mongoose";

export const ORDER_STATUS = Object.freeze({
  PENDING: "pending",
  CONFIRMED: "confirmed",
  PROCESSING: "processing",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  RETURNED: "returned",
});

export const PAYMENT_STATUS = Object.freeze({
  PENDING: "pending",
  PAID: "paid",
  FAILED: "failed",
  REFUNDED: "refunded",
  PARTIALLY_REFUNDED: "partially_refunded",
});

export const PAYMENT_METHOD = Object.freeze({
  STRIPE: "stripe",
  COD: "cod",
});

const OrderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    image: {
      type: String,
      default: "",
    },
    sku: {
      type: String,
      default: "",
      trim: true,
    },
    size: {
      type: String,
      default: "Standard",
      trim: true,
    },
    color: {
      type: String,
      default: "Standard",
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: [0, "Item price cannot be negative"],
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, "Quantity must be at least 1"],
    },
    subtotal: {
      type: Number,
      required: true,
      min: [0, "Item subtotal cannot be negative"],
    },
  },
  { _id: true }
);

const AddressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Recipient full name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Recipient email is required"],
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: [true, "Contact phone number is required"],
      trim: true,
    },
    streetAddress: {
      type: String,
      required: [true, "Street address is required"],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    postalCode: {
      type: String,
      required: [true, "Postal code is required"],
      trim: true,
    },
    state: {
      type: String,
      default: "",
      trim: true,
    },
    country: {
      type: String,
      default: "US",
      trim: true,
    },
  },
  { _id: false }
);

const OrderStatusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      required: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
    updatedBy: {
      type: String,
      default: "system",
      trim: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      uppercase: true,
    },
    checkoutRequestId: {
      type: String,
      trim: true,
    },
    checkoutRequestHash: {
      type: String,
      select: false,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
      default: null,
      index: true,
    },
    items: {
      type: [OrderItemSchema],
      validate: {
        validator: function (items) {
          return Array.isArray(items) && items.length > 0;
        },
        message: "An order must contain at least one item",
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: [0, "Subtotal cannot be negative"],
    },
    shippingFee: {
      type: Number,
      default: 0,
      min: [0, "Shipping fee cannot be negative"],
    },
    tax: {
      type: Number,
      default: 0,
      min: [0, "Tax cannot be negative"],
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, "Discount cannot be negative"],
    },
    coupon: {
      couponId: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon", default: null },
      code: { type: String, default: null, uppercase: true, trim: true },
      discountType: { type: String, default: null },
      discountValue: { type: Number, default: null },
      discountAmount: { type: Number, default: 0 },
      eligibleSubtotal: { type: Number, default: null },
      shippingDiscount: { type: Number, default: 0 },
      _id: false,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [0, "Total amount cannot be negative"],
    },
    currency: {
      type: String,
      default: "usd",
      lowercase: true,
      trim: true,
    },
    shippingAddress: {
      type: AddressSchema,
      required: true,
    },
    billingAddress: {
      type: AddressSchema,
      default: null,
    },
    paymentMethod: {
      type: String,
      enum: Object.values(PAYMENT_METHOD),
      default: PAYMENT_METHOD.STRIPE,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    orderStatus: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING,
      index: true,
    },
    stripeSessionId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    stripePaymentIntentId: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    inventoryDeducted: {
      type: Boolean,
      default: false,
      index: true,
    },
    cancellation: {
      isCancelled: {
        type: Boolean,
        default: false,
      },
      cancelledAt: {
        type: Date,
        default: null,
      },
      reason: {
        type: String,
        default: "",
        trim: true,
      },
      cancelledBy: {
        type: String,
        default: null, // "customer" | "admin" | "system"
      },
    },
    refund: {
      isRefunded: {
        type: Boolean,
        default: false,
      },
      refundedAt: {
        type: Date,
        default: null,
      },
      amount: {
        type: Number,
        default: 0,
      },
      reason: {
        type: String,
        default: "",
        trim: true,
      },
      stripeRefundId: {
        type: String,
        default: null,
      },
    },
    statusHistory: {
      type: [OrderStatusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound indexes for user queries and admin lookups
OrderSchema.index({ user: 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, createdAt: -1 });
OrderSchema.index({ paymentStatus: 1, createdAt: -1 });
OrderSchema.index(
  { user: 1, checkoutRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { checkoutRequestId: { $type: "string" } },
  },
);

// Admin order listing default view (GET /api/admin/orders?sort=newest) and
// date-range-only filters: newest/oldest across all statuses.
OrderSchema.index({ createdAt: -1 });

// Helper to format clean safe object for frontend delivery
OrderSchema.methods.toSafeObject = function () {
  return {
    _id: this._id.toString(),
    id: this._id.toString(),
    orderNumber: this.orderNumber,
    user: this.user ? (this.user._id ? this.user._id.toString() : this.user.toString()) : null,
    items: (this.items || []).map((item) => ({
      _id: item._id?.toString(),
      id: item._id?.toString(),
      product: item.product?._id ? item.product._id.toString() : item.product?.toString(),
      variantId: item.variantId?.toString() || null,
      name: item.name,
      image: item.image,
      sku: item.sku,
      size: item.size,
      color: item.color,
      price: item.price,
      quantity: item.quantity,
      subtotal: item.subtotal,
    })),
    subtotal: this.subtotal,
    shippingFee: this.shippingFee,
    tax: this.tax,
    discount: this.discount,
    coupon: this.coupon || null,
    totalAmount: this.totalAmount,
    currency: this.currency,
    shippingAddress: this.shippingAddress,
    billingAddress: this.billingAddress,
    paymentMethod: this.paymentMethod,
    paymentStatus: this.paymentStatus,
    orderStatus: this.orderStatus,
    stripeSessionId: this.stripeSessionId,
    stripePaymentIntentId: this.stripePaymentIntentId,
    inventoryDeducted: this.inventoryDeducted,
    cancellation: this.cancellation,
    refund: this.refund,
    statusHistory: this.statusHistory,
    createdAt: this.createdAt instanceof Date ? this.createdAt.toISOString() : this.createdAt,
    updatedAt: this.updatedAt instanceof Date ? this.updatedAt.toISOString() : this.updatedAt,
  };
};

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
