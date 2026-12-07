import { createHash } from "node:crypto";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Product, { slugify } from "@/models/Product";
import Order, { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } from "@/models/Order";
import { VALID_ORDER_TRANSITIONS } from "@/lib/order-status";
import { findProductVariant } from "@/utils/product-inventory";
import { validateCoupon } from "@/services/coupons/coupon.service";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function orderError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function getCheckoutRequestHash(orderData) {
  const request = {
    user: orderData.user?.toString() || null,
    items: orderData.items.map((item) => ({
      product: item.product.toString(),
      variantId: item.variantId?.toString() || null,
      size: item.size,
      color: item.color,
      price: item.price,
      quantity: item.quantity,
      subtotal: item.subtotal,
    })),
    shippingAddress: orderData.shippingAddress,
    paymentMethod: orderData.paymentMethod,
    subtotal: orderData.subtotal,
    shippingFee: orderData.shippingFee,
    tax: orderData.tax,
    discount: orderData.discount,
    totalAmount: orderData.totalAmount,
  };

  return createHash("sha256").update(JSON.stringify(request)).digest("hex");
}

/**
 * Generate a clean human-readable unique order number
 * Format: MP-YYYYMMDD-XXXX (e.g., MP-20261130-9842)
 */
export function generateOrderNumber() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `MP-${year}${month}${day}-${randomSuffix}`;
}

/**
 * Server-side Price & Inventory Verification
 * NEVER trusts frontend prices, discounts, or stock counts.
 */
export async function verifyAndCalculateOrderData({ userId, items, address, paymentMethod, couponCode }) {
  await connectDB();

  const preparedItems = [];
  let calculatedSubtotal = 0;

  for (const rawItem of items) {
    const productId = rawItem.productId || rawItem.id || rawItem._id;
    const requestedQty = Math.max(1, parseInt(rawItem.quantity, 10) || 1);
    const isObjectId = mongoose.Types.ObjectId.isValid(productId);

    let product = isObjectId ? await Product.findById(productId) : null;
    const productSlug =
      typeof rawItem.productSlug === "string" && rawItem.productSlug.trim()
        ? slugify(rawItem.productSlug)
        : typeof rawItem.productName === "string"
          ? slugify(rawItem.productName)
          : "";

    if (!product && productSlug) {
      product = await Product.findOne({ slug: productSlug });
    }

    if (!product) {
      if (!isObjectId && !productSlug) {
        throw orderError(`Invalid product ID: ${productId}`);
      }
      throw orderError(
        "A product in your cart is no longer available. Remove it and try again.",
        409,
      );
    }

    if (product.status !== "active") {
      throw orderError(
        `Product "${product.name}" is no longer available for purchase`,
        409,
      );
    }

    // Verify the exact selected variant instead of falling back to product stock.
    const selectedSize = rawItem.selectedSize || rawItem.size || "Standard";
    const selectedColor = rawItem.selectedColor || rawItem.color || "Standard";
    let matchedSku = product.SKU || "";
    let availableStock = product.stock;
    let orderSize = selectedSize;
    let orderColor = selectedColor;

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const variant = findProductVariant(
        product.variants,
        selectedSize,
        selectedColor,
      );
      if (!variant) {
        throw orderError(
          `The selected size and color for "${product.name}" are no longer available`,
          409,
        );
      }
      availableStock = variant.stock;
      matchedSku = variant.sku || matchedSku;
      orderSize = variant.size;
      orderColor = variant.color;
    }

    if (availableStock < requestedQty) {
      throw orderError(
        `Insufficient stock for "${product.name}" (${selectedSize}/${selectedColor}). Requested: ${requestedQty}, Available: ${availableStock}`,
        409,
      );
    }

    // Always use actual database price
    const unitPrice = Number(product.price);
    const itemSubtotal = parseFloat((unitPrice * requestedQty).toFixed(2));
    calculatedSubtotal += itemSubtotal;

    // Snapshot image: primary image or first image url
    const imageUrl = product.images?.[0]?.url || product.image || "";
    const selectedVariant =
      Array.isArray(product.variants) && product.variants.length > 0
        ? findProductVariant(product.variants, orderSize, orderColor)
        : null;

    preparedItems.push({
      product: product._id,
      variantId: selectedVariant?._id || null,
      name: product.name,
      image: imageUrl,
      sku: matchedSku,
      size: orderSize,
      color: orderColor,
      price: unitPrice,
      quantity: requestedQty,
      subtotal: itemSubtotal,
      _category: product.category || "",
    });
  }

  calculatedSubtotal = parseFloat(calculatedSubtotal.toFixed(2));

  // Server-side business calculation: Free shipping >= $150, 8% tax
  const shippingFee = calculatedSubtotal >= 150 || calculatedSubtotal === 0 ? 0 : 12.99;

  // Coupon discount (overrides legacy flat discount)
  let discount = 0;
  let shippingDiscount = 0;
  let couponSnapshot = null;

  if (couponCode && couponCode.trim()) {
    const guestIdentifier = address?.email ? address.email.trim().toLowerCase() : null;
    const couponItems = preparedItems.map((item) => ({
      product: item.product.toString(),
      price: item.price,
      quantity: item.quantity,
      subtotal: item.subtotal,
      category: item._category || "",
    }));

    const couponResult = await validateCoupon({
      code: couponCode,
      items: couponItems,
      shippingFee,
      customerId: userId || null,
      guestIdentifier: userId ? null : guestIdentifier,
    });

    discount = couponResult.discountAmount;
    shippingDiscount = couponResult.shippingDiscount;
    couponSnapshot = {
      couponId: couponResult.coupon._id,
      code: couponResult.coupon.code,
      discountType: couponResult.coupon.discountType,
      discountValue: couponResult.coupon.discountValue,
      discountAmount: couponResult.discountAmount,
      eligibleSubtotal: couponResult.eligibleSubtotal,
      shippingDiscount: couponResult.shippingDiscount,
    };
  } else {
    // Legacy flat discount for orders > $200 (only when no coupon applied)
    discount = calculatedSubtotal > 200 ? 25.0 : 0;
  }

  const effectiveShipping = Math.max(0, shippingFee - shippingDiscount);
  const tax = parseFloat((calculatedSubtotal * 0.08).toFixed(2));
  const totalAmount = Math.max(
    0,
    parseFloat((calculatedSubtotal + effectiveShipping + tax - discount).toFixed(2))
  );

  // Generate unique order number with fallback collision check
  let orderNumber = generateOrderNumber();
  let existing = await Order.findOne({ orderNumber }).lean();
  let attempts = 0;
  while (existing && attempts < 5) {
    orderNumber = generateOrderNumber();
    existing = await Order.findOne({ orderNumber }).lean();
    attempts++;
  }

  return {
    orderNumber,
    user: userId,
    items: preparedItems,
    subtotal: calculatedSubtotal,
    shippingFee: effectiveShipping,
    tax,
    discount,
    ...(couponSnapshot ? { coupon: couponSnapshot } : {}),
    totalAmount,
    currency: "usd",
    shippingAddress: {
      fullName: address.fullName.trim(),
      email: address.email.trim().toLowerCase(),
      phone: address.phone.trim(),
      streetAddress: address.streetAddress.trim(),
      city: address.city.trim(),
      postalCode: address.postalCode.trim(),
      state: address.state?.trim() || "",
      country: address.country?.trim() || "US",
    },
    paymentMethod: paymentMethod || PAYMENT_METHOD.STRIPE,
    paymentStatus: PAYMENT_STATUS.PENDING,
    orderStatus: ORDER_STATUS.PENDING,
    inventoryDeducted: false,
    statusHistory: [
      {
        status: ORDER_STATUS.PENDING,
        note: "Order created, awaiting payment authorization",
        updatedBy: "customer",
        timestamp: new Date(),
      },
    ],
  };
}

/**
 * Create a new Order in MongoDB
 */
export async function createOrder(orderData) {
  await connectDB();
  const hasCheckoutRequestId = Boolean(orderData.checkoutRequestId);
  const requestFilter = hasCheckoutRequestId
    ? {
        user: orderData.user || null,
        checkoutRequestId: orderData.checkoutRequestId,
      }
    : null;
  const requestHash = hasCheckoutRequestId
    ? getCheckoutRequestHash(orderData)
    : null;

  if (requestFilter) {
    const existingOrder = await Order.findOne(requestFilter).select(
      "+checkoutRequestHash",
    );
    if (existingOrder) {
      if (existingOrder.checkoutRequestHash !== requestHash) {
        throw orderError(
          "This checkout request ID was already used with different order details",
          409,
        );
      }
      return existingOrder;
    }

    orderData.checkoutRequestHash = requestHash;
  }

  const session = await mongoose.startSession();
  let orderId;

  try {
    await session.withTransaction(async () => {
      const [order] = await Order.create([orderData], { session });
      orderId = order._id;
      await deductOrderInventoryInSession(orderId, session, {
        requirePaid: false,
      });
    });
  } catch (error) {
    if (requestFilter && error.code === 11000) {
      const existingOrder = await Order.findOne(requestFilter).select(
        "+checkoutRequestHash",
      );
      if (existingOrder) {
        if (existingOrder.checkoutRequestHash !== requestHash) {
          throw orderError(
            "This checkout request ID was already used with different order details",
            409,
          );
        }
        return existingOrder;
      }
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return Order.findById(orderId);
}

async function deductOrderInventoryInSession(
  orderId,
  session,
  { requirePaid = true } = {},
) {
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      ...(requirePaid ? { paymentStatus: PAYMENT_STATUS.PAID } : {}),
      inventoryDeducted: false,
    },
    { $set: { inventoryDeducted: true } },
    { new: true, session }
  );

  if (!order) return;

  for (const item of order.items) {
    const product = await Product.findById(item.product).session(session);
    if (!product) {
      throw orderError(`Product "${item.name}" is no longer available`, 409);
    }

    const update = { $inc: { stock: -item.quantity } };
    const filter = {
      _id: item.product,
      status: "active",
      stock: { $gte: item.quantity },
    };
    const options = { session };

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const variant =
        (item.variantId && product.variants.id(item.variantId)) ||
        findProductVariant(product.variants, item.size, item.color);
      if (!variant) {
        throw orderError(
          `The selected size and color for "${item.name}" are no longer available`,
          409,
        );
      }

      filter.variants = {
        $elemMatch: {
          _id: variant._id,
          stock: { $gte: item.quantity },
        },
      };
      update.$inc["variants.$[variant].stock"] = -item.quantity;
      options.arrayFilters = [
        { "variant._id": variant._id, "variant.stock": { $gte: item.quantity } },
      ];
    }

    const result = await Product.updateOne(filter, update, options);
    if (result.modifiedCount !== 1) {
      throw orderError(
        `Insufficient stock for "${item.name}" (${item.size}/${item.color}). Please update your bag and try again.`,
        409,
      );
    }
  }
}

export async function deductOrderInventory(orderId, transactionSession) {
  await connectDB();

  if (transactionSession) {
    await deductOrderInventoryInSession(orderId, transactionSession);
    return Order.findById(orderId).session(transactionSession);
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(() => deductOrderInventoryInSession(orderId, session));
  } finally {
    await session.endSession();
  }

  return Order.findById(orderId);
}

/**
 * Restore stock when order is cancelled or refunded
 */
async function restoreOrderInventoryInSession(orderId, session) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, inventoryDeducted: true },
    { $set: { inventoryDeducted: false } },
    { new: true, session }
  );

  if (!order) return;

  for (const item of order.items) {
    const product = await Product.findById(item.product).session(session);
    if (!product) {
      throw new Error(
        `Cannot restore stock because product "${item.name}" no longer exists`,
      );
    }

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const variant =
        (item.variantId && product.variants.id(item.variantId)) ||
        findProductVariant(product.variants, item.size, item.color);
      if (!variant) {
        throw new Error(
          `Cannot restore stock for "${item.name}" because its ${item.size}/${item.color} variant no longer exists`,
        );
      }

      variant.stock += item.quantity;
      product.stock += item.quantity;
    } else {
      product.stock += item.quantity;
    }

    await product.save({ session });
  }
}

export async function restoreOrderInventory(orderId, transactionSession) {
  await connectDB();

  if (transactionSession) {
    await restoreOrderInventoryInSession(orderId, transactionSession);
    return Order.findById(orderId).session(transactionSession);
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(() => restoreOrderInventoryInSession(orderId, session));
  } finally {
    await session.endSession();
  }

  return Order.findById(orderId);
}

/**
 * Fetch orders for a specific customer
 */
export async function getCustomerOrders(userId, { page = 1, limit = 10, status } = {}) {
  await connectDB();

  const query = { user: userId };
  if (status && Object.values(ORDER_STATUS).includes(status)) {
    query.orderStatus = status;
  }

  const skip = (Math.max(1, page) - 1) * Math.min(50, limit);
  const total = await Order.countDocuments(query);
  const orders = await Order.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate("items.product", "name slug images");

  return {
    orders: orders.map((o) => o.toSafeObject()),
    pagination: {
      page: Math.max(1, page),
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Fetch a single order by ID or orderNumber
 */
export async function getOrderByIdOrNumber(idOrNumber) {
  await connectDB();

  const isObjectId = mongoose.Types.ObjectId.isValid(idOrNumber);
  const query = isObjectId ? { _id: idOrNumber } : { orderNumber: idOrNumber };

  return Order.findOne(query).populate("user", "name email");
}

/**
 * Cancel an order as customer
 */
export async function cancelCustomerOrder(orderId, userId, reason = "Cancelled by customer") {
  await connectDB();
  const session = await mongoose.startSession();
  let cancelledOrder;

  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) throw orderError("Order not found", 404);

      if (!order.user || order.user.toString() !== userId.toString()) {
        throw orderError("You do not have permission to cancel this order", 403);
      }

      const eligibleStatuses = [ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED];
      if (!eligibleStatuses.includes(order.orderStatus)) {
        throw orderError(
          `Order cannot be cancelled in its current status (${order.orderStatus}). Please contact customer support.`,
          409,
        );
      }
      if (
        [
          PAYMENT_STATUS.PAID,
          PAYMENT_STATUS.PARTIALLY_REFUNDED,
          PAYMENT_STATUS.REFUNDED,
        ].includes(order.paymentStatus)
      ) {
        throw orderError(
          "Paid orders cannot be cancelled here. Please contact customer support for a refund.",
          409,
        );
      }

      if (order.inventoryDeducted) {
        await restoreOrderInventory(order._id, session);
        order.inventoryDeducted = false;
      }

      order.orderStatus = ORDER_STATUS.CANCELLED;
      order.cancellation = {
        isCancelled: true,
        cancelledAt: new Date(),
        reason: reason || "Cancelled by customer",
        cancelledBy: "customer",
      };
      order.statusHistory.push({
        status: ORDER_STATUS.CANCELLED,
        note: `Order cancelled by customer: ${reason || "No reason specified"}`,
        updatedBy: "customer",
        timestamp: new Date(),
      });

      await order.save({ session });
      cancelledOrder = order.toSafeObject();
    });
  } finally {
    await session.endSession();
  }

  return cancelledOrder;
}

/**
 * Admin: Get all orders with search, filters, pagination, date range, and overview statistics
 */
export async function getAdminOrders({
  page = 1,
  limit = 20,
  search = "",
  orderStatus = "",
  paymentStatus = "",
  startDate = "",
  endDate = "",
  sort = "newest",
  includeStats = true,
} = {}) {
  await connectDB();

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const query = {};

  if (orderStatus && orderStatus !== "all") {
    query.orderStatus = orderStatus;
  }

  if (paymentStatus && paymentStatus !== "all") {
    query.paymentStatus = paymentStatus;
  }

  if (startDate || endDate) {
    query.createdAt = {};
    let parsedStart = null;
    let parsedEnd = null;

    if (startDate) {
      parsedStart = new Date(startDate);
      if (Number.isNaN(parsedStart.getTime())) {
        throw new Error("Invalid start date");
      }
      query.createdAt.$gte = parsedStart;
    }

    if (endDate) {
      parsedEnd = new Date(endDate);
      if (Number.isNaN(parsedEnd.getTime())) {
        throw new Error("Invalid end date");
      }
      parsedEnd.setHours(23, 59, 59, 999);
      query.createdAt.$lte = parsedEnd;
    }

    if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
      throw new Error("Start date cannot be later than end date");
    }
  }

  if (search && search.trim()) {
    const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
    query.$or = [
      { orderNumber: searchRegex },
      { "shippingAddress.fullName": searchRegex },
      { "shippingAddress.email": searchRegex },
      { "shippingAddress.phone": searchRegex },
      { stripeSessionId: searchRegex },
    ];
  }

  // Sorting
  let sortQuery = { createdAt: -1 };
  if (sort === "oldest") {
    sortQuery = { createdAt: 1 };
  } else if (sort === "amount-desc") {
    sortQuery = { totalAmount: -1 };
  } else if (sort === "amount-asc") {
    sortQuery = { totalAmount: 1 };
  }

  const skip = (safePage - 1) * safeLimit;
  const statsPromise = includeStats
    ? Order.aggregate([
        {
          $facet: {
            statusCounts: [
              {
                $group: {
                  _id: "$orderStatus",
                  count: { $sum: 1 },
                },
              },
            ],
            needsAttention: [
              {
                $match: {
                  $or: [
                    { orderStatus: ORDER_STATUS.PENDING },
                    {
                      paymentStatus: PAYMENT_STATUS.FAILED,
                      orderStatus: { $ne: ORDER_STATUS.CANCELLED },
                    },
                  ],
                },
              },
              { $count: "count" },
            ],
            revenue: [
              {
                $match: {
                  paymentStatus: {
                    $in: [
                      PAYMENT_STATUS.PAID,
                      PAYMENT_STATUS.PARTIALLY_REFUNDED,
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  totalRevenue: {
                    $sum: {
                      $max: [
                        0,
                        {
                          $subtract: [
                            "$totalAmount",
                            { $ifNull: ["$refund.amount", 0] },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            ],
            totalCount: [
              {
                $count: "total",
              },
            ],
          },
        },
      ])
    : Promise.resolve(null);

  const [total, orders, statsAggregation] = await Promise.all([
    Order.countDocuments(query),
    Order.find(query)
      .sort(sortQuery)
      .skip(skip)
      .limit(safeLimit)
      .populate("user", "name email"),
    statsPromise,
  ]);

  const rawStatus = statsAggregation?.[0]?.statusCounts || [];
  const statusMap = rawStatus.reduce((acc, curr) => {
    acc[curr._id] = curr.count;
    return acc;
  }, {});

  const confirmedOrders = statusMap[ORDER_STATUS.CONFIRMED] || 0;
  const processingOrders = statusMap[ORDER_STATUS.PROCESSING] || 0;
  const shippedOrders = statusMap[ORDER_STATUS.SHIPPED] || 0;

  const stats = statsAggregation
    ? {
        totalOrders: statsAggregation[0]?.totalCount?.[0]?.total || 0,
        pendingOrders: statusMap[ORDER_STATUS.PENDING] || 0,
        confirmedOrders,
        processingOrders,
        shippedOrders,
        deliveredOrders: statusMap[ORDER_STATUS.DELIVERED] || 0,
        cancelledOrders: statusMap[ORDER_STATUS.CANCELLED] || 0,
        returnedOrders: statusMap[ORDER_STATUS.RETURNED] || 0,
        needsAttentionOrders:
          statsAggregation[0]?.needsAttention?.[0]?.count || 0,
        inProgressOrders: confirmedOrders + processingOrders + shippedOrders,
        totalRevenue: parseFloat(
          (statsAggregation[0]?.revenue?.[0]?.totalRevenue || 0).toFixed(2),
        ),
      }
    : null;

  return {
    orders: orders.map((o) => o.toSafeObject()),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit) || 1,
    },
    stats,
  };
}

/**
 * Admin: Update order status with strict transition guards
 */
export async function updateOrderStatusAdmin(orderId, newStatus, note = "", adminUser) {
  await connectDB();
  const session = await mongoose.startSession();
  let updatedOrder;

  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(orderId).session(session);
      if (!order) throw new Error("Order not found");

      if (!Object.values(ORDER_STATUS).includes(newStatus)) {
        throw new Error(`Invalid order status: ${newStatus}`);
      }
      if (order.orderStatus === newStatus) {
        throw new Error(`Order is already in "${newStatus}" status.`);
      }

      const allowedTransitions = VALID_ORDER_TRANSITIONS[order.orderStatus] || [];
      if (!allowedTransitions.includes(newStatus)) {
        throw new Error(
          `Invalid status transition from "${order.orderStatus}" to "${newStatus}".`,
        );
      }

      if (newStatus === ORDER_STATUS.CANCELLED) {
        if (order.inventoryDeducted) {
          await restoreOrderInventory(order._id, session);
          order.inventoryDeducted = false;
        }
        order.cancellation = {
          isCancelled: true,
          cancelledAt: new Date(),
          reason: note || "Cancelled by administrator",
          cancelledBy: "admin",
        };
      }

      if (
        [ORDER_STATUS.CONFIRMED, ORDER_STATUS.PROCESSING, ORDER_STATUS.SHIPPED].includes(newStatus) &&
        !order.inventoryDeducted &&
        order.paymentStatus === PAYMENT_STATUS.PAID
      ) {
        await deductOrderInventory(order._id, session);
        order.inventoryDeducted = true;
      }

      order.orderStatus = newStatus;
      order.statusHistory.push({
        status: newStatus,
        note: note || `Order status updated to ${newStatus} by admin`,
        updatedBy: `admin (${adminUser.name || adminUser.email})`,
        timestamp: new Date(),
      });

      await order.save({ session });
      updatedOrder = order.toSafeObject();
    });
  } finally {
    await session.endSession();
  }

  return updatedOrder;
}
