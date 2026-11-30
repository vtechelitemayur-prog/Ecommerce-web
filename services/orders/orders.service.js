import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import Order, { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } from "@/models/Order";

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
export async function verifyAndCalculateOrderData({ userId, items, address, paymentMethod }) {
  await connectDB();

  const preparedItems = [];
  let calculatedSubtotal = 0;

  for (const rawItem of items) {
    const productId = rawItem.productId || rawItem.id || rawItem._id;
    const requestedQty = Math.max(1, parseInt(rawItem.quantity, 10) || 1);

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      throw new Error(`Invalid product ID: ${productId}`);
    }

    let product = await Product.findById(productId);
    if (!product && typeof rawItem.productSlug === "string" && rawItem.productSlug.trim()) {
      product = await Product.findOne({ slug: rawItem.productSlug.trim() });
    }

    if (!product) {
      throw new Error("A product in your cart is no longer available. Remove it and try again.");
    }

    if (product.status !== "active") {
      throw new Error(`Product "${product.name}" is no longer available for purchase`);
    }

    // Check variant stock if specified, else overall stock
    const selectedSize = rawItem.selectedSize || rawItem.size || "Standard";
    const selectedColor = rawItem.selectedColor || rawItem.color || "Standard";
    let matchedSku = product.SKU || "";
    let availableStock = product.stock;

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const variant = product.variants.find(
        (v) =>
          (v.size || "").toLowerCase() === selectedSize.toLowerCase() &&
          (v.color || "").toLowerCase() === selectedColor.toLowerCase()
      );

      if (variant) {
        availableStock = variant.stock;
        matchedSku = variant.sku || matchedSku;
      }
    }

    if (availableStock < requestedQty) {
      throw new Error(
        `Insufficient stock for "${product.name}" (${selectedSize}/${selectedColor}). Requested: ${requestedQty}, Available: ${availableStock}`
      );
    }

    // Always use actual database price
    const unitPrice = Number(product.price);
    const itemSubtotal = parseFloat((unitPrice * requestedQty).toFixed(2));
    calculatedSubtotal += itemSubtotal;

    // Snapshot image: primary image or first image url
    const imageUrl = product.images?.[0]?.url || product.image || "";

    preparedItems.push({
      product: product._id,
      name: product.name,
      image: imageUrl,
      sku: matchedSku,
      size: selectedSize,
      color: selectedColor,
      price: unitPrice,
      quantity: requestedQty,
      subtotal: itemSubtotal,
    });
  }

  calculatedSubtotal = parseFloat(calculatedSubtotal.toFixed(2));

  // Server-side business calculation: Free shipping >= $150, discount for orders > $200, 8% tax
  const shippingFee = calculatedSubtotal >= 150 || calculatedSubtotal === 0 ? 0 : 12.99;
  const discount = calculatedSubtotal > 200 ? 25.0 : 0;
  const tax = parseFloat((calculatedSubtotal * 0.08).toFixed(2));
  const totalAmount = Math.max(0, parseFloat((calculatedSubtotal + shippingFee + tax - discount).toFixed(2)));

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
    shippingFee,
    tax,
    discount,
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
  const order = new Order(orderData);
  await order.save();
  return order;
}

/**
 * Deduct stock safely (idempotent - checks order.inventoryDeducted)
 */
export async function deductOrderInventory(orderId) {
  await connectDB();
  const order = await Order.findById(orderId);
  if (!order || order.inventoryDeducted) {
    return order; // Already deducted or not found
  }

  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (!product) continue;

    // Deduct from variant if matching
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const variantIdx = product.variants.findIndex(
        (v) =>
          (v.size || "").toLowerCase() === (item.size || "").toLowerCase() &&
          (v.color || "").toLowerCase() === (item.color || "").toLowerCase()
      );

      if (variantIdx !== -1) {
        const currentStock = product.variants[variantIdx].stock;
        product.variants[variantIdx].stock = Math.max(0, currentStock - item.quantity);
      }
    }

    // Decrement overall product stock
    product.stock = Math.max(0, product.stock - item.quantity);
    await product.save();
  }

  order.inventoryDeducted = true;
  await order.save();
  return order;
}

/**
 * Restore stock when order is cancelled or refunded
 */
export async function restoreOrderInventory(orderId) {
  await connectDB();
  const order = await Order.findById(orderId);
  if (!order || !order.inventoryDeducted) {
    return order; // Nothing was deducted to restore
  }

  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (!product) continue;

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const variantIdx = product.variants.findIndex(
        (v) =>
          (v.size || "").toLowerCase() === (item.size || "").toLowerCase() &&
          (v.color || "").toLowerCase() === (item.color || "").toLowerCase()
      );

      if (variantIdx !== -1) {
        product.variants[variantIdx].stock += item.quantity;
      }
    }

    product.stock += item.quantity;
    await product.save();
  }

  order.inventoryDeducted = false;
  await order.save();
  return order;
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

  const order = await Order.findById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  // Ownership verification
  if (order.user.toString() !== userId.toString()) {
    const err = new Error("You do not have permission to cancel this order");
    err.status = 403;
    throw err;
  }

  // Check eligibility: Only pending or confirmed orders can be cancelled by customer
  const eligibleStatuses = [ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED];
  if (!eligibleStatuses.includes(order.orderStatus)) {
    throw new Error(
      `Order cannot be cancelled in its current status (${order.orderStatus}). Please contact customer support.`
    );
  }

  // Restore inventory if it was deducted
  if (order.inventoryDeducted) {
    await restoreOrderInventory(order._id);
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

  await order.save();
  return order.toSafeObject();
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
} = {}) {
  await connectDB();

  const query = {};

  if (orderStatus && orderStatus !== "all") {
    query.orderStatus = orderStatus;
  }

  if (paymentStatus && paymentStatus !== "all") {
    query.paymentStatus = paymentStatus;
  }

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) {
      const start = new Date(startDate);
      if (!isNaN(start.getTime())) {
        query.createdAt.$gte = start;
      }
    }
    if (endDate) {
      const end = new Date(endDate);
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }
  }

  if (search) {
    const searchRegex = new RegExp(search.trim(), "i");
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

  const skip = (Math.max(1, page) - 1) * Math.min(100, limit);
  const total = await Order.countDocuments(query);
  const orders = await Order.find(query)
    .sort(sortQuery)
    .skip(skip)
    .limit(limit)
    .populate("user", "name email");

  // Compute live overview metrics across all orders for summary cards
  const statsAggregation = await Order.aggregate([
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
        revenue: [
          {
            $match: { paymentStatus: PAYMENT_STATUS.PAID },
          },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$totalAmount" },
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
  ]);

  const rawStatus = statsAggregation[0]?.statusCounts || [];
  const statusMap = rawStatus.reduce((acc, curr) => {
    acc[curr._id] = curr.count;
    return acc;
  }, {});

  const stats = {
    totalOrders: statsAggregation[0]?.totalCount?.[0]?.total || 0,
    pendingOrders: statusMap[ORDER_STATUS.PENDING] || 0,
    confirmedOrders: statusMap[ORDER_STATUS.CONFIRMED] || 0,
    processingOrders: statusMap[ORDER_STATUS.PROCESSING] || 0,
    shippedOrders: statusMap[ORDER_STATUS.SHIPPED] || 0,
    deliveredOrders: statusMap[ORDER_STATUS.DELIVERED] || 0,
    cancelledOrders: statusMap[ORDER_STATUS.CANCELLED] || 0,
    returnedOrders: statusMap[ORDER_STATUS.RETURNED] || 0,
    totalRevenue: parseFloat((statsAggregation[0]?.revenue?.[0]?.totalRevenue || 0).toFixed(2)),
  };

  return {
    orders: orders.map((o) => o.toSafeObject()),
    pagination: {
      page: Math.max(1, page),
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
    stats,
  };
}

/**
 * Admin: Update order status with transition guards
 */
export async function updateOrderStatusAdmin(orderId, newStatus, note = "", adminUser) {
  await connectDB();

  const order = await Order.findById(orderId);
  if (!order) {
    throw new Error("Order not found");
  }

  if (!Object.values(ORDER_STATUS).includes(newStatus)) {
    throw new Error(`Invalid order status: ${newStatus}`);
  }

  // Prevent invalid status transitions
  if (order.orderStatus === ORDER_STATUS.CANCELLED && newStatus !== ORDER_STATUS.CANCELLED) {
    throw new Error("A cancelled order cannot be reactivated or updated to active statuses.");
  }

  if (order.orderStatus === ORDER_STATUS.DELIVERED && [ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED, ORDER_STATUS.PROCESSING].includes(newStatus)) {
    throw new Error("A delivered order cannot be moved backward to pending, confirmed, or processing.");
  }

  // If transitioning to cancelled, restore stock
  if (newStatus === ORDER_STATUS.CANCELLED && order.orderStatus !== ORDER_STATUS.CANCELLED) {
    if (order.inventoryDeducted) {
      await restoreOrderInventory(order._id);
    }
    order.cancellation = {
      isCancelled: true,
      cancelledAt: new Date(),
      reason: note || "Cancelled by administrator",
      cancelledBy: "admin",
    };
  }

  // If transitioning to confirmed/processing/delivered and stock wasn't deducted yet, deduct
  if (
    [ORDER_STATUS.CONFIRMED, ORDER_STATUS.PROCESSING, ORDER_STATUS.SHIPPED].includes(newStatus) &&
    !order.inventoryDeducted &&
    order.paymentStatus === PAYMENT_STATUS.PAID
  ) {
    await deductOrderInventory(order._id);
  }

  order.orderStatus = newStatus;
  order.statusHistory.push({
    status: newStatus,
    note: note || `Order status updated to ${newStatus} by admin`,
    updatedBy: `admin (${adminUser.name || adminUser.email})`,
    timestamp: new Date(),
  });

  await order.save();
  return order.toSafeObject();
}
