"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  MapPin,
  CreditCard,
  Banknote,
  RotateCcw,
  XCircle,
  Edit,
  CheckCircle2,
  Package,
  Truck,
  Copy,
  Check,
  RefreshCw,
  FileText,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  canOrderBeCancelled,
  canOrderBeRefunded,
  formatOrderCurrency,
  formatOrderDate,
  getAllowedNextStatuses,
  getOrderStatusMeta,
  getPaymentStatusMeta,
  getRemainingRefundableAmount,
} from "@/lib/order-status";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  Modal,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { ErrorState } from "@/components/feedback";

const OrderActionModals = dynamic(
  () => import("@/components/admin/orders/OrderActionModals"),
  {
    loading: () => (
      <Modal isOpen hideCloseButton title="Loading order action">
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </Modal>
    ),
  },
);

const ORDER_STEPS = [
  { key: "pending", label: "Pending", icon: Clock },
  { key: "confirmed", label: "Confirmed", icon: CheckCircle2 },
  { key: "processing", label: "Processing", icon: Package },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "delivered", label: "Delivered", icon: CheckCircle2 },
];

export default function AdminOrderDetailClient({ params }) {
  const orderId = params?.id;
  const {
    isAuthenticated,
    isLoading: authLoading,
    authFetch,
    isAdmin,
    hasPermission,
  } = useAuth();
  const { showToast } = useCart();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [modalType, setModalType] = useState(null);
  const requestSeqRef = useRef(0);
  const requestControllerRef = useRef(null);
  const copyResetTimerRef = useRef(null);

  const fetchOrder = useCallback(async ({ silent = false } = {}) => {
    if (!orderId) return;
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const requestSeq = ++requestSeqRef.current;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Order not found or access denied");
      }
      if (requestSeq === requestSeqRef.current) setOrder(data.order);
    } catch (err) {
      if (!controller.signal.aborted && requestSeq === requestSeqRef.current) {
        setError(err.message || "Failed to load order details");
      }
    } finally {
      if (requestSeq === requestSeqRef.current) setLoading(false);
    }
  }, [orderId, authFetch]);

  useEffect(() => {
    if (!authLoading && isAuthenticated && isAdmin && hasPermission("orders.view")) {
      fetchOrder();
    }
    return () => {
      requestSeqRef.current += 1;
      requestControllerRef.current?.abort();
    };
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, fetchOrder]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin || !hasPermission("orders.view")) {
      return;
    }

    const refreshVisibleOrder = () => {
      if (document.visibilityState === "visible") {
        void fetchOrder({ silent: true });
      }
    };
    const interval = setInterval(refreshVisibleOrder, 15000);
    document.addEventListener("visibilitychange", refreshVisibleOrder);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshVisibleOrder);
    };
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, fetchOrder]);

  useEffect(
    () => () => {
      if (copyResetTimerRef.current) {
        clearTimeout(copyResetTimerRef.current);
      }
    },
    [],
  );

  const copyToClipboard = async (text, key) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast("Copied to clipboard", "success");
      if (copyResetTimerRef.current) {
        clearTimeout(copyResetTimerRef.current);
      }
      copyResetTimerRef.current = setTimeout(() => {
        copyResetTimerRef.current = null;
        setCopiedKey(null);
      }, 2000);
    } catch {
      showToast("Could not copy to clipboard", "error");
    }
  };

  if (!authLoading && (!isAuthenticated || !isAdmin || !hasPermission("orders.view"))) {
    return (
      <ErrorState
        variant="warning"
        title="Access Restricted"
        description="You must be signed in with order viewing permissions to view this order."
        action={
          <Button href="/admin/login" size="sm">
            Go to Admin Login
          </Button>
        }
      />
    );
  }

  if (loading || authLoading) {
    return (
      <div
        role="status"
        aria-label="Loading order details"
        className="space-y-6 animate-pulse"
      >
        <Skeleton className="h-7 w-40" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-60 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <ErrorState
        title="Unable to Load Order"
        description={error || "The requested order could not be found."}
        action={
          <>
            <Button size="sm" onClick={fetchOrder}>
              Retry
            </Button>
            <Button href="/admin/orders" variant="outline" size="sm">
              Back to Orders
            </Button>
          </>
        }
      />
    );
  }

  const orderCfg = getOrderStatusMeta(order.orderStatus);
  const paymentCfg = getPaymentStatusMeta(order.paymentStatus);
  const allowedNext = getAllowedNextStatuses(order.orderStatus);
  const canUpdateStatus =
    hasPermission("orders.update") && allowedNext.length > 0;
  const canRefund = hasPermission("orders.refund") && canOrderBeRefunded(order);
  const canCancel = hasPermission("orders.cancel") && canOrderBeCancelled(order);

  const isCancelled =
    order.orderStatus === "cancelled" || order.cancellation?.isCancelled;
  const isReturned = order.orderStatus === "returned";
  const currentStepIndex = ORDER_STEPS.findIndex(
    (s) => s.key === order.orderStatus
  );

  const refundedAmount = Number(order.refund?.amount || 0);
  const remainingRefundable = getRemainingRefundableAmount(order);
  const totalItemsCount = (order.items || []).reduce(
    (sum, i) => sum + (Number(i.quantity) || 1),
    0
  );

  const customerName =
    order.shippingAddress?.fullName || order.user?.name || "Guest Customer";
  const customerEmail =
    order.shippingAddress?.email || order.user?.email || "Not provided";
  const customerPhone = order.shippingAddress?.phone || "Not provided";

  const chronologicalHistory = Array.isArray(order.statusHistory)
    ? [...order.statusHistory].sort(
        (a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0)
      )
    : [];

  return (
    <div className="space-y-6">
      {/* 1. Order Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77796D] hover:text-[#292D22] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#292D22] tracking-tight break-all">
              {order.orderNumber}
            </h1>
            <Badge
              variant={orderCfg.variant}
              size="md"
              dot
              dotClassName={orderCfg.dotClass}
            >
              {orderCfg.label}
            </Badge>
            <Badge variant={paymentCfg.variant} size="md">
              Payment: {paymentCfg.label}
            </Badge>
          </div>

          <p className="text-xs text-[#77796D] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Placed on {formatOrderDate(order.createdAt)}
          </p>
        </div>

        {/* Permitted & State-Valid Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchOrder}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>

          {canUpdateStatus && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setModalType("status")}
              leftIcon={<Edit className="w-3.5 h-3.5" />}
            >
              Update Status
            </Button>
          )}

          {canRefund && (
            <Button
              variant="purple-outline"
              size="sm"
              onClick={() => setModalType("refund")}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Process Refund
            </Button>
          )}

          {canCancel && (
            <Button
              variant="danger-outline"
              size="sm"
              onClick={() => setModalType("cancel")}
              leftIcon={<XCircle className="w-3.5 h-3.5" />}
            >
              Cancel Order
            </Button>
          )}
        </div>
      </div>

      {/* 2. Order Timeline / Cancellation & Return State */}
      {isCancelled ? (
        <Alert
          variant="error"
          title="Order Cancelled"
          icon={<XCircle className="w-5 h-5" />}
        >
          <p>
            {order.cancellation?.reason
              ? `Reason: ${order.cancellation.reason}`
              : "This order has been cancelled."}
          </p>
          <p className="mt-1 text-[11px] opacity-90">
            Cancelled by{" "}
            <strong className="capitalize">
              {order.cancellation?.cancelledBy || "system"}
            </strong>{" "}
            on{" "}
            {formatOrderDate(
              order.cancellation?.cancelledAt || order.updatedAt
            )}
            {order.inventoryDeducted === false &&
              " · Reserved stock is not deducted / has been restored."}
          </p>
        </Alert>
      ) : isReturned ? (
        <Alert
          variant="neutral"
          title="Order Returned"
          icon={<RotateCcw className="w-5 h-5" />}
        >
          This order has been marked as returned. Verify physical receipt of items before issuing any remaining refund.
        </Alert>
      ) : (
        <Card padding="md">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-xs font-semibold text-[#77796D] uppercase tracking-wider">
              Fulfillment Timeline
            </h2>
            {order.paymentStatus === "failed" && (
              <Badge variant="danger" size="xs">
                Payment Failed
              </Badge>
            )}
          </div>

          {order.paymentStatus === "failed" && (
            <Alert variant="warning" className="mb-5">
              Payment authorization failed for this order. Fulfillment should not proceed until payment succeeds or the order is cancelled.
            </Alert>
          )}

          <div className="relative">
            <div className="hidden sm:block absolute top-5 left-0 right-0 h-1 bg-[#EAE6D8] z-0" />
            <div
              className="hidden sm:block absolute top-5 left-0 h-1 bg-[#606B45] z-0 transition-all duration-500"
              style={{
                width: `${
                  (Math.max(0, currentStepIndex) / (ORDER_STEPS.length - 1)) *
                  100
                }%`,
              }}
            />

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 relative z-10">
              {ORDER_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isDone = currentStepIndex >= idx;
                const isCurrent = currentStepIndex === idx;

                return (
                  <div
                    key={step.key}
                    className="flex flex-col items-center text-center"
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                        isCurrent
                          ? "bg-[#606B45] text-white ring-4 ring-[#606B45]/20 shadow-xs"
                          : isDone
                          ? "bg-[#606B45] text-white"
                          : "bg-[#F7F5EC] text-[#77796D] border border-[#EAE6D8]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-xs mt-2 font-medium ${
                        isCurrent
                          ? "text-[#606B45] font-semibold"
                          : isDone
                          ? "text-[#292D22]"
                          : "text-[#77796D]"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {/* Main 2-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Products & Order History */}
        <div className="lg:col-span-2 space-y-6">
          {/* 5. Products */}
          <Card padding="none" className="overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE6D8] flex items-center justify-between">
              <CardTitle>
                <Package className="w-4 h-4 text-[#606B45]" />
                Products ({order.items?.length || 0})
              </CardTitle>
              <span className="text-xs text-[#77796D]">
                {totalItemsCount} {totalItemsCount === 1 ? "unit" : "units"}
              </span>
            </div>

            {!order.items || order.items.length === 0 ? (
              <p className="p-6 text-xs text-[#77796D]">
                No line items recorded on this order.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow interactive={false}>
                    <TableHead className="pl-6">Product</TableHead>
                    <TableHead>SKU / Variant</TableHead>
                    <TableHead className="text-center">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right pr-6">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item, idx) => (
                    <TableRow key={item._id || item.id || idx}>
                      <TableCell className="pl-6">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <div className="w-12 h-14 bg-[#F7F5EC] rounded-xl border border-[#EAE6D8] overflow-hidden shrink-0 relative">
                            {item.image ? (
                              <Image
                                src={item.image}
                                alt={item.name || "Product"}
                                fill
                                sizes="48px"
                                className="object-cover"
                                unoptimized
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                                <Package className="w-5 h-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#292D22] leading-snug line-clamp-2">
                              {item.name || "Unavailable Product"}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="text-xs text-[#77796D]">
                        <div className="font-mono text-[#292D22]">
                          {item.sku || "N/A"}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {item.size && (
                            <Badge variant="subtle" size="xs" className="font-normal">
                              Size: {item.size}
                            </Badge>
                          )}
                          {item.color && (
                            <Badge variant="subtle" size="xs" className="font-normal">
                              Color: {item.color}
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="text-center font-semibold text-[#292D22]">
                        {item.quantity}
                      </TableCell>

                      <TableCell className="text-right font-mono text-[#77796D] whitespace-nowrap">
                        {formatOrderCurrency(item.price, order.currency)}
                      </TableCell>

                      <TableCell className="text-right pr-6 font-mono font-semibold text-[#292D22] whitespace-nowrap">
                        {formatOrderCurrency(
                          item.subtotal ?? item.price * item.quantity,
                          order.currency
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          {/* 8. Order History */}
          <Card padding="md">
            <CardHeader className="pb-3">
              <CardTitle>
                <Clock className="w-4 h-4 text-[#606B45]" />
                Order History
              </CardTitle>
            </CardHeader>

            <div className="pt-4">
              {chronologicalHistory.length > 0 ? (
                <div className="relative border-l border-[#EAE6D8] ml-2.5 space-y-5">
                  {chronologicalHistory.map((entry, idx) => {
                    const cfg = getOrderStatusMeta(entry.status);
                    return (
                      <div key={idx} className="relative pl-6">
                        <span
                          aria-hidden="true"
                          className={`absolute -left-[7px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-white ${cfg.dotClass}`}
                        />
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <Badge variant={cfg.variant} size="xs">
                            {cfg.label}
                          </Badge>
                          <span className="text-[11px] text-[#77796D]">
                            {formatOrderDate(entry.timestamp)}
                          </span>
                        </div>
                        {entry.note && (
                          <p className="text-xs text-[#292D22] mt-1.5 bg-[#F7F5EC]/70 px-3 py-2 rounded-xl border border-[#EAE6D8]">
                            {entry.note}
                          </p>
                        )}
                        <p className="text-[11px] text-[#77796D] mt-1">
                          Updated by:{" "}
                          <span className="font-medium text-[#292D22]">
                            {entry.updatedBy || "system"}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#77796D]">
                  No status events have been recorded for this order yet.
                </p>
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Customer, Shipping, Payment & Financial Summary */}
        <div className="space-y-6">
          {/* 3. Customer Information */}
          <Card padding="md">
            <CardHeader className="pb-3">
              <CardTitle>
                <User className="w-4 h-4 text-[#606B45]" />
                Customer Information
              </CardTitle>
            </CardHeader>

            <div className="pt-4 space-y-2.5 text-xs">
              <p className="text-sm font-semibold text-[#292D22] break-words">
                {customerName}
              </p>

              <div className="flex items-center gap-2 text-[#77796D]">
                <Mail className="w-3.5 h-3.5 text-[#606B45] shrink-0" />
                {customerEmail !== "Not provided" ? (
                  <a
                    href={`mailto:${customerEmail}`}
                    className="text-[#606B45] hover:underline truncate"
                  >
                    {customerEmail}
                  </a>
                ) : (
                  <span>Not provided</span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[#77796D]">
                <Phone className="w-3.5 h-3.5 text-[#606B45] shrink-0" />
                {customerPhone !== "Not provided" ? (
                  <a
                    href={`tel:${customerPhone}`}
                    className="text-[#292D22] hover:underline"
                  >
                    {customerPhone}
                  </a>
                ) : (
                  <span>Not provided</span>
                )}
              </div>
            </div>
          </Card>

          {/* 4. Shipping Information */}
          <Card padding="md">
            <CardHeader className="pb-3">
              <CardTitle>
                <MapPin className="w-4 h-4 text-[#606B45]" />
                Shipping Information
              </CardTitle>
            </CardHeader>

            <div className="pt-4 space-y-1.5 text-xs text-[#77796D]">
              <p className="font-semibold text-[#292D22]">
                {order.shippingAddress?.fullName || "Not provided"}
              </p>
              <p>{order.shippingAddress?.streetAddress || "No street address"}</p>
              <p>
                {[
                  order.shippingAddress?.city,
                  order.shippingAddress?.state,
                  order.shippingAddress?.postalCode,
                ]
                  .filter(Boolean)
                  .join(", ") || "—"}
              </p>
              <p>{order.shippingAddress?.country || "US"}</p>
            </div>
          </Card>

          {/* 6. Payment Information */}
          <Card padding="md">
            <CardHeader className="pb-3">
              <CardTitle>
                <CreditCard className="w-4 h-4 text-[#606B45]" />
                Payment Information
              </CardTitle>
            </CardHeader>

            <div className="pt-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#77796D]">Method</span>
                <span className="font-semibold text-[#292D22] inline-flex items-center gap-1.5">
                  {order.paymentMethod === "stripe" ? (
                    <>
                      <CreditCard className="w-3.5 h-3.5 text-[#606B45]" />
                      Stripe Checkout
                    </>
                  ) : (
                    <>
                      <Banknote className="w-3.5 h-3.5 text-[#606B45]" />
                      Cash on Delivery
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#77796D]">Status</span>
                <Badge variant={paymentCfg.variant} size="xs">
                  {paymentCfg.label}
                </Badge>
              </div>

              {order.stripeSessionId && (
                <div className="pt-2.5 border-t border-[#F7F5EC]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[#77796D]">Checkout Session ID</span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(order.stripeSessionId, "session")}
                      aria-label="Copy Checkout Session ID"
                      className="text-[#77796D] hover:text-[#292D22] inline-flex items-center gap-1 text-[11px]"
                    >
                      {copiedKey === "session" ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedKey === "session" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="font-mono text-[11px] text-[#292D22] bg-[#F7F5EC] p-2 rounded-xl border border-[#EAE6D8] break-all">
                    {order.stripeSessionId}
                  </p>
                </div>
              )}

              {order.stripePaymentIntentId && (
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[#77796D]">Payment Intent ID</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(order.stripePaymentIntentId, "intent")
                      }
                      aria-label="Copy Payment Intent ID"
                      className="text-[#77796D] hover:text-[#292D22] inline-flex items-center gap-1 text-[11px]"
                    >
                      {copiedKey === "intent" ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedKey === "intent" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="font-mono text-[11px] text-[#292D22] bg-[#F7F5EC] p-2 rounded-xl border border-[#EAE6D8] break-all">
                    {order.stripePaymentIntentId}
                  </p>
                </div>
              )}

              {order.refund?.isRefunded && (
                <Alert
                  variant="purple"
                  title={`Refund Issued (${formatOrderCurrency(
                    order.refund.amount,
                    order.currency
                  )})`}
                >
                  {order.refund.reason && <p>Reason: {order.refund.reason}</p>}
                  {order.refund.refundedAt && (
                    <p className="text-[11px] mt-0.5">
                      Date: {formatOrderDate(order.refund.refundedAt)}
                    </p>
                  )}
                  {order.refund.stripeRefundId && (
                    <p className="font-mono text-[10px] mt-0.5 break-all">
                      Refund ID: {order.refund.stripeRefundId}
                    </p>
                  )}
                </Alert>
              )}
            </div>
          </Card>

          {/* 7. Financial Summary */}
          <Card padding="md">
            <CardHeader className="pb-3">
              <CardTitle>
                <FileText className="w-4 h-4 text-[#606B45]" />
                Financial Summary
              </CardTitle>
            </CardHeader>

            <div className="pt-4 space-y-2.5 text-xs text-[#77796D]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-[#292D22]">
                  {formatOrderCurrency(order.subtotal, order.currency)}
                </span>
              </div>

              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-mono text-[#292D22]">
                  {order.shippingFee === 0
                    ? "Free"
                    : formatOrderCurrency(order.shippingFee, order.currency)}
                </span>
              </div>

              {Number(order.discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">
                    -{formatOrderCurrency(order.discount, order.currency)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Tax</span>
                <span className="font-mono text-[#292D22]">
                  {formatOrderCurrency(order.tax || 0, order.currency)}
                </span>
              </div>

              <div className="pt-2.5 border-t border-[#EAE6D8] flex justify-between items-baseline font-semibold text-[#292D22]">
                <span className="text-sm">Total</span>
                <span className="font-heading font-bold text-lg text-[#292D22]">
                  {formatOrderCurrency(order.totalAmount, order.currency)}
                </span>
              </div>

              {["paid", "partially_refunded", "refunded"].includes(
                order.paymentStatus
              ) && (
                <div className="pt-2.5 border-t border-[#F7F5EC] space-y-1.5">
                  <div className="flex justify-between text-purple-700">
                    <span>Refunded Amount</span>
                    <span className="font-mono font-medium">
                      {formatOrderCurrency(refundedAmount, order.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#606B45]">
                    <span>Remaining Refundable</span>
                    <span className="font-mono">
                      {formatOrderCurrency(remainingRefundable, order.currency)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {modalType && (
        <OrderActionModals
          order={order}
          modalType={modalType}
          onClose={() => setModalType(null)}
          onSuccess={(updated) => {
            if (updated) setOrder(updated);
            else fetchOrder();
          }}
        />
      )}
    </div>
  );
}
