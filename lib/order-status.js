/**
 * Centralized status metadata, transition rules, and formatting helpers
 * for orders and payments across Storefront and Admin Panel.
 */
export const ORDER_STATUS_META = {
  pending: {
    label: "Pending",
    variant: "warning",
    dotClass: "bg-amber-500",
  },
  confirmed: {
    label: "Confirmed",
    variant: "info",
    dotClass: "bg-blue-500",
  },
  processing: {
    label: "Processing",
    variant: "purple",
    dotClass: "bg-purple-500",
  },
  shipped: {
    label: "Shipped",
    variant: "indigo",
    dotClass: "bg-indigo-500",
  },
  delivered: {
    label: "Delivered",
    variant: "success",
    dotClass: "bg-emerald-500",
  },
  cancelled: {
    label: "Cancelled",
    variant: "danger",
    dotClass: "bg-red-500",
  },
  returned: {
    label: "Returned",
    variant: "neutral",
    dotClass: "bg-stone-500",
  },
};

export const PAYMENT_STATUS_META = {
  pending: {
    label: "Pending",
    variant: "warning",
  },
  paid: {
    label: "Paid",
    variant: "success",
  },
  failed: {
    label: "Failed",
    variant: "danger",
  },
  refunded: {
    label: "Refunded",
    variant: "purple",
  },
  partially_refunded: {
    label: "Partially Refunded",
    variant: "purple",
  },
};

/**
 * Valid forward order status transitions enforced on both backend and UI.
 */
export const VALID_ORDER_TRANSITIONS = Object.freeze({
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
});

export function getOrderStatusMeta(status) {
  return ORDER_STATUS_META[status] || ORDER_STATUS_META.pending;
}

export function getPaymentStatusMeta(status) {
  return PAYMENT_STATUS_META[status] || PAYMENT_STATUS_META.pending;
}

export function getAllowedNextStatuses(currentStatus) {
  return VALID_ORDER_TRANSITIONS[currentStatus] || [];
}

export function getRemainingRefundableAmount(order) {
  if (!order) return 0;
  const total = Number(order.totalAmount || 0);
  const refunded = Number(order.refund?.amount || 0);
  return Math.max(0, Number((total - refunded).toFixed(2)));
}

export function canOrderBeCancelled(order) {
  if (!order) return false;
  return !["delivered", "cancelled", "returned"].includes(order.orderStatus);
}

export function canOrderBeRefunded(order) {
  if (!order) return false;
  return (
    ["paid", "partially_refunded"].includes(order.paymentStatus) &&
    getRemainingRefundableAmount(order) > 0
  );
}

export function formatOrderCurrency(amount, currency = "usd") {
  const numeric = Number(amount || 0);
  const safeCurrency = (currency || "usd").toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(numeric) ? numeric : 0);
  } catch {
    return `$${(Number.isFinite(numeric) ? numeric : 0).toFixed(2)}`;
  }
}

export function formatOrderDate(dateValue, { includeTime = true } = {}) {
  if (!dateValue) return "N/A";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "N/A";

  if (!includeTime) {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
