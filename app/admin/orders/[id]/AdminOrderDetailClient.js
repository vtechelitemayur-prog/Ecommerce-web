"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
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
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  X,
  RefreshCw,
  FileText,
  DollarSign,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import AdminNav from "@/components/admin/AdminNav";
import {
  ORDER_STATUS_CONFIG,
  PAYMENT_STATUS_CONFIG,
} from "../AdminOrdersClient";

const ORDER_STEPS = [
  { key: "pending", label: "Pending", icon: Clock },
  { key: "confirmed", label: "Confirmed", icon: CheckCircle2 },
  { key: "processing", label: "Processing", icon: Package },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "delivered", label: "Delivered", icon: CheckCircle2 },
];

export default function AdminOrderDetailClient({ params }) {
  const router = useRouter();
  const orderId = params?.id;
  const { user, isAuthenticated, isLoading: authLoading, authFetch, isAdmin } = useAuth();
  const { showToast } = useCart();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  // Modals state
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [submittingStatus, setSubmittingStatus] = useState(false);

  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundType, setRefundType] = useState("full");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Fetch Order
  const fetchOrder = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Order not found or access denied");
      }
      setOrder(data.order);
      setNewStatus(data.order.orderStatus);
    } catch (err) {
      setError(err.message || "Failed to load order details");
    } finally {
      setLoading(false);
    }
  }, [orderId, authFetch]);

  useEffect(() => {
    if (!authLoading && isAuthenticated && isAdmin) {
      fetchOrder();
    }
  }, [authLoading, isAuthenticated, isAdmin, fetchOrder]);

  const copyToClipboard = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast("Copied to clipboard!", "success");
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Status Update Handler
  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!newStatus || newStatus === order.orderStatus) {
      showToast("Please select a different order status", "error");
      return;
    }

    setSubmittingStatus(true);
    try {
      const res = await authFetch(`/api/admin/orders/${order.id || order._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: newStatus,
          note: statusNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update order status");
      }
      showToast("Order status updated successfully", "success");
      setStatusModalOpen(false);
      setStatusNote("");
      fetchOrder();
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    } finally {
      setSubmittingStatus(false);
    }
  };

  // Refund Handler
  const handleProcessRefund = async (e) => {
    e.preventDefault();
    const isPartial = refundType === "partial";
    const amountVal = isPartial ? parseFloat(refundAmount) : null;

    if (isPartial && (!amountVal || amountVal <= 0)) {
      showToast("Please enter a valid refund amount", "error");
      return;
    }

    setSubmittingRefund(true);
    try {
      const res = await authFetch(`/api/admin/orders/${order.id || order._id}/refund`, {
        method: "POST",
        body: JSON.stringify({
          amount: amountVal,
          reason: refundReason.trim() || "Admin initiated refund",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process refund");
      }
      showToast("Refund processed successfully", "success");
      setRefundModalOpen(false);
      setRefundAmount("");
      setRefundReason("");
      fetchOrder();
    } catch (err) {
      showToast(err.message || "Failed to process refund", "error");
    } finally {
      setSubmittingRefund(false);
    }
  };

  // Cancel Handler
  const handleCancelOrder = async (e) => {
    e.preventDefault();
    setSubmittingCancel(true);
    try {
      const res = await authFetch(`/api/admin/orders/${order.id || order._id}/cancel`, {
        method: "POST",
        body: JSON.stringify({
          reason: cancelReason.trim() || "Cancelled by admin",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to cancel order");
      }
      showToast("Order cancelled & inventory restored successfully", "success");
      setCancelModalOpen(false);
      setCancelReason("");
      fetchOrder();
    } catch (err) {
      showToast(err.message || "Failed to cancel order", "error");
    } finally {
      setSubmittingCancel(false);
    }
  };

  const formatCurrency = (val, currency = "INR") => {
    const symbol = currency.toLowerCase() === "usd" ? "$" : "₹";
    return `${symbol}${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Auth Protection Check
  if (!authLoading && (!isAuthenticated || !isAdmin)) {
    return (
      <div className="min-h-screen bg-[#F7F5EC] flex items-center justify-center p-6">
        <div className="mp-card max-w-md w-full p-8 text-center bg-white border border-[#EAE6D8]">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-serif text-[#2C331E] font-semibold mb-2">Access Restricted</h2>
          <p className="text-sm text-stone-600 mb-6">
            You must be logged in as an administrator to view this order.
          </p>
          <button
            onClick={() => router.push("/login?redirect=/admin/orders")}
            className="w-full py-2.5 bg-[#606B45] text-white rounded font-medium hover:bg-[#414B30] transition-colors"
          >
            Go to Admin Login
          </button>
        </div>
      </div>
    );
  }

  // Loading View
  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-[#F7F5EC]">
        <AdminNav />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col items-center justify-center">
          <div className="w-10 h-10 border-3 border-[#606B45] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-stone-600 text-sm font-medium">Loading order details...</p>
        </div>
      </div>
    );
  }

  // Error View
  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#F7F5EC]">
        <AdminNav />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="mp-card p-8 bg-white border border-red-200 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-serif text-[#2C331E] font-semibold mb-2">Error Loading Order</h2>
            <p className="text-sm text-stone-600 mb-6">{error || "Order not found"}</p>
            <div className="flex justify-center gap-4">
              <button
                onClick={fetchOrder}
                className="px-4 py-2 bg-[#606B45] text-white text-sm rounded font-medium hover:bg-[#414B30] transition-colors"
              >
                Retry
              </button>
              <Link
                href="/admin/orders"
                className="px-4 py-2 border border-stone-300 text-stone-700 text-sm rounded font-medium hover:bg-stone-50 transition-colors"
              >
                Back to Orders
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Calculate order progress index
  const currentStepIndex = ORDER_STEPS.findIndex((s) => s.key === order.orderStatus);
  const isCancelled = order.orderStatus === "cancelled" || order.cancellation?.isCancelled;
  const isReturned = order.orderStatus === "returned";
  const canRefund =
    (order.paymentStatus === "paid" || order.paymentStatus === "partially_refunded") &&
    (!order.refund?.isRefunded || order.refund?.amount < order.totalAmount);
  const canCancel =
    order.orderStatus !== "delivered" &&
    order.orderStatus !== "cancelled" &&
    order.orderStatus !== "returned";

  const orderCfg = ORDER_STATUS_CONFIG[order.orderStatus] || ORDER_STATUS_CONFIG.pending;
  const paymentCfg = PAYMENT_STATUS_CONFIG[order.paymentStatus] || PAYMENT_STATUS_CONFIG.pending;

  return (
    <div className="min-h-screen bg-[#F7F5EC] pb-20">
      <AdminNav />

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Top Header / Breadcrumbs */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-stone-500 mb-1">
              <Link href="/admin/orders" className="hover:text-[#606B45] flex items-center gap-1 font-medium">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders
              </Link>
              <span>/</span>
              <span className="font-mono text-stone-700">{order.orderNumber}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-serif text-[#2C331E] font-semibold tracking-tight">
                Order {order.orderNumber}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${orderCfg.bg}`}
              >
                <span className={`w-2 h-2 rounded-full ${orderCfg.dot}`} />
                {orderCfg.label}
              </span>
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${paymentCfg.bg}`}
              >
                Payment: {paymentCfg.label}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Placed on {formatDate(order.createdAt)}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setNewStatus(order.orderStatus);
                setStatusNote("");
                setStatusModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#606B45] text-white rounded text-sm font-medium hover:bg-[#414B30] transition-colors shadow-sm"
            >
              <Edit className="w-4 h-4" /> Update Status
            </button>

            {canRefund && (
              <button
                onClick={() => {
                  setRefundType("full");
                  setRefundAmount((order.totalAmount - (order.refund?.amount || 0)).toFixed(2));
                  setRefundReason("");
                  setRefundModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-50 text-purple-800 border border-purple-200 rounded text-sm font-medium hover:bg-purple-100 transition-colors shadow-sm"
              >
                <RotateCcw className="w-4 h-4" /> Process Refund
              </button>
            )}

            {canCancel && (
              <button
                onClick={() => {
                  setCancelReason("");
                  setCancelModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-50 text-red-700 border border-red-200 rounded text-sm font-medium hover:bg-red-100 transition-colors shadow-sm"
              >
                <XCircle className="w-4 h-4" /> Cancel Order
              </button>
            )}
          </div>
        </div>

        {/* Cancellation or Return Alert Banner */}
        {isCancelled && (
          <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
            <XCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
            <div className="text-sm">
              <h4 className="font-semibold text-red-900">Order is Cancelled</h4>
              <p className="text-red-700 mt-0.5">
                {order.cancellation?.reason
                  ? `Reason: "${order.cancellation.reason}"`
                  : "This order has been cancelled."}{" "}
                Cancelled by: <strong className="capitalize">{order.cancellation?.cancelledBy || "Admin"}</strong> on{" "}
                {formatDate(order.cancellation?.cancelledAt || order.updatedAt)}.
              </p>
              {order.inventoryDeducted === false && (
                <p className="text-xs text-red-800 mt-1 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline" /> Reserved inventory has been safely restored to stock.
                </p>
              )}
            </div>
          </div>
        )}

        {isReturned && (
          <div className="mb-6 p-4 rounded-lg bg-stone-100 border border-stone-300 flex items-start gap-3">
            <RotateCcw className="w-5 h-5 text-stone-700 mt-0.5 shrink-0" />
            <div className="text-sm">
              <h4 className="font-semibold text-stone-900">Order Returned</h4>
              <p className="text-stone-700 mt-0.5">
                This order has been marked as returned by customer. Please verify physical receipt of goods before issuing any pending refund.
              </p>
            </div>
          </div>
        )}

        {/* Order Progress Timeline */}
        {!isCancelled && !isReturned && (
          <div className="mb-8 p-6 rounded-lg bg-white border border-[#EAE6D8] shadow-sm">
            <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-5">
              Order Fulfillment Progress
            </h3>
            <div className="relative">
              {/* Desktop Progress Bar Line */}
              <div className="hidden sm:block absolute top-1/2 left-0 right-0 h-1 bg-stone-200 -translate-y-1/2 z-0" />
              <div
                className="hidden sm:block absolute top-1/2 left-0 h-1 bg-[#606B45] -translate-y-1/2 z-0 transition-all duration-500"
                style={{
                  width: `${(Math.max(0, currentStepIndex) / (ORDER_STEPS.length - 1)) * 100}%`,
                }}
              />

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 relative z-10">
                {ORDER_STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const isDone = currentStepIndex >= idx;
                  const isCurrent = currentStepIndex === idx;

                  return (
                    <div key={step.key} className="flex flex-col items-center text-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                          isCurrent
                            ? "bg-[#606B45] text-white ring-4 ring-[#606B45]/20 shadow"
                            : isDone
                            ? "bg-[#606B45] text-white"
                            : "bg-stone-100 text-stone-400 border border-stone-300"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span
                        className={`text-xs mt-2 font-medium ${
                          isCurrent
                            ? "text-[#606B45] font-semibold"
                            : isDone
                            ? "text-stone-900"
                            : "text-stone-400"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 2-Column Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main / Left 2 Cols */}
          <div className="lg:col-span-2 space-y-8">
            {/* Order Items Table Card */}
            <div className="bg-white rounded-lg border border-[#EAE6D8] shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EAE6D8] flex items-center justify-between">
                <h2 className="text-base font-serif text-[#2C331E] font-semibold flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#606B45]" />
                  Order Items ({order.items?.length || 0})
                </h2>
                <span className="text-xs text-stone-500">
                  Total Items: {order.items?.reduce((sum, i) => sum + i.quantity, 0) || 0}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-stone-50 text-[11px] font-semibold text-stone-500 uppercase tracking-wider border-b border-stone-200">
                      <th className="py-3 px-6">Product Details</th>
                      <th className="py-3 px-4">SKU / Specs</th>
                      <th className="py-3 px-4 text-center">Qty</th>
                      <th className="py-3 px-4 text-right">Unit Price</th>
                      <th className="py-3 px-6 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-sm">
                    {order.items?.map((item, idx) => (
                      <tr key={item._id || item.id || idx} className="hover:bg-stone-50/50 transition-colors">
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-14 bg-stone-100 rounded border border-stone-200 overflow-hidden shrink-0 relative">
                              {item.image ? (
                                <Image
                                  src={item.image}
                                  alt={item.name}
                                  fill
                                  sizes="48px"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-stone-300">
                                  <Package className="w-6 h-6" />
                                </div>
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-stone-900 leading-tight">{item.name}</p>
                              {item.product && (
                                <Link
                                  href={`/products/${item.product}`}
                                  target="_blank"
                                  className="text-xs text-[#606B45] hover:underline inline-flex items-center gap-0.5 mt-0.5"
                                >
                                  View in storefront <ExternalLink className="w-3 h-3" />
                                </Link>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-xs text-stone-600">
                          <div className="font-mono text-stone-500">{item.sku || "N/A"}</div>
                          <div className="flex items-center gap-2 mt-1">
                            {item.size && (
                              <span className="bg-stone-100 px-1.5 py-0.5 rounded text-[11px] text-stone-700">
                                Size: {item.size}
                              </span>
                            )}
                            {item.color && (
                              <span className="bg-stone-100 px-1.5 py-0.5 rounded text-[11px] text-stone-700">
                                Color: {item.color}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center font-medium text-stone-800">
                          {item.quantity}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-xs text-stone-700">
                          {formatCurrency(item.price, order.currency)}
                        </td>
                        <td className="py-4 px-6 text-right font-mono text-sm font-semibold text-stone-900">
                          {formatCurrency(item.subtotal || item.price * item.quantity, order.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Audit Status History Log */}
            <div className="bg-white rounded-lg border border-[#EAE6D8] shadow-sm p-6">
              <h2 className="text-base font-serif text-[#2C331E] font-semibold flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-[#606B45]" />
                Status Change Log & Audit History
              </h2>

              {order.statusHistory && order.statusHistory.length > 0 ? (
                <div className="relative border-l border-stone-200 ml-3 space-y-6 my-2">
                  {[...order.statusHistory].reverse().map((entry, idx) => {
                    const cfg = ORDER_STATUS_CONFIG[entry.status] || ORDER_STATUS_CONFIG.pending;
                    return (
                      <div key={idx} className="relative pl-6">
                        <div
                          className={`absolute -left-2 top-1 w-4 h-4 rounded-full border-2 border-white ${cfg.dot}`}
                        />
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded border ${cfg.bg}`}>
                            {cfg.label}
                          </span>
                          <span className="text-xs text-stone-400">
                            {formatDate(entry.timestamp)}
                          </span>
                        </div>
                        {entry.note && (
                          <p className="text-xs text-stone-600 mt-1 bg-stone-50 p-2 rounded border border-stone-200 font-sans">
                            {entry.note}
                          </p>
                        )}
                        <p className="text-[11px] text-stone-400 mt-1">
                          Updated by: <span className="text-stone-600 font-medium">{entry.updatedBy || "System"}</span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-stone-500 italic">
                  No individual transition notes logged yet. Status transitions are recorded automatically.
                </p>
              )}
            </div>
          </div>

          {/* Right Column / Customer & Payment Cards */}
          <div className="space-y-8">
            {/* Customer Information Card */}
            <div className="bg-white rounded-lg border border-[#EAE6D8] shadow-sm p-6">
              <h2 className="text-base font-serif text-[#2C331E] font-semibold flex items-center gap-2 mb-4 pb-3 border-b border-stone-100">
                <User className="w-4 h-4 text-[#606B45]" />
                Customer Information
              </h2>

              <div className="space-y-4 text-xs">
                <div>
                  <span className="text-stone-400 block text-[11px] uppercase tracking-wider font-semibold mb-1">
                    Contact Details
                  </span>
                  <div className="font-medium text-stone-900 text-sm">
                    {order.shippingAddress?.fullName || "Guest Customer"}
                  </div>
                  {order.shippingAddress?.email && (
                    <a
                      href={`mailto:${order.shippingAddress.email}`}
                      className="text-[#606B45] hover:underline flex items-center gap-1.5 mt-1"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {order.shippingAddress.email}
                    </a>
                  )}
                  {order.shippingAddress?.phone && (
                    <a
                      href={`tel:${order.shippingAddress.phone}`}
                      className="text-stone-600 hover:text-stone-900 flex items-center gap-1.5 mt-1"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {order.shippingAddress.phone}
                    </a>
                  )}
                  {order.user && (
                    <div className="mt-2 text-[11px] text-stone-400 font-mono">
                      User Account ID: {order.user}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-stone-100">
                  <span className="text-stone-400 block text-[11px] uppercase tracking-wider font-semibold mb-1">
                    Shipping Address
                  </span>
                  <div className="text-stone-700 leading-relaxed">
                    <p className="font-medium text-stone-900">{order.shippingAddress?.fullName}</p>
                    <p>{order.shippingAddress?.streetAddress}</p>
                    <p>
                      {order.shippingAddress?.city}
                      {order.shippingAddress?.state ? `, ${order.shippingAddress.state}` : ""}{" "}
                      {order.shippingAddress?.postalCode}
                    </p>
                    <p>{order.shippingAddress?.country || "IN"}</p>
                  </div>
                </div>

                {order.billingAddress && (
                  <div className="pt-3 border-t border-stone-100">
                    <span className="text-stone-400 block text-[11px] uppercase tracking-wider font-semibold mb-1">
                      Billing Address
                    </span>
                    <div className="text-stone-700 leading-relaxed">
                      <p className="font-medium text-stone-900">{order.billingAddress?.fullName}</p>
                      <p>{order.billingAddress?.streetAddress}</p>
                      <p>
                        {order.billingAddress?.city}
                        {order.billingAddress?.state ? `, ${order.billingAddress.state}` : ""}{" "}
                        {order.billingAddress?.postalCode}
                      </p>
                      <p>{order.billingAddress?.country || "IN"}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Payment & Gateway Information */}
            <div className="bg-white rounded-lg border border-[#EAE6D8] shadow-sm p-6">
              <h2 className="text-base font-serif text-[#2C331E] font-semibold flex items-center gap-2 mb-4 pb-3 border-b border-stone-100">
                <CreditCard className="w-4 h-4 text-[#606B45]" />
                Payment & Gateway
              </h2>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Payment Method:</span>
                  <span className="font-semibold text-stone-900 capitalize flex items-center gap-1">
                    {order.paymentMethod === "stripe" ? (
                      <>
                        <CreditCard className="w-3.5 h-3.5 text-blue-600" /> Stripe Payment
                      </>
                    ) : (
                      <>
                        <Banknote className="w-3.5 h-3.5 text-stone-600" /> Cash on Delivery (COD)
                      </>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Payment Status:</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium border ${paymentCfg.bg}`}>
                    {paymentCfg.label}
                  </span>
                </div>

                {/* Stripe Checkout Session ID */}
                {order.stripeSessionId && (
                  <div className="pt-2 border-t border-stone-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-stone-500">Stripe Session ID:</span>
                      <button
                        onClick={() => copyToClipboard(order.stripeSessionId, "session")}
                        className="text-stone-400 hover:text-stone-700 flex items-center gap-1 text-[11px]"
                        title="Copy session ID"
                      >
                        {copiedKey === "session" ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedKey === "session" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="font-mono text-[11px] text-stone-700 bg-stone-50 p-1.5 rounded border border-stone-200 break-all select-all">
                      {order.stripeSessionId}
                    </p>
                  </div>
                )}

                {/* Stripe Payment Intent ID */}
                {order.stripePaymentIntentId && (
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-stone-500">Stripe Payment Intent:</span>
                      <button
                        onClick={() => copyToClipboard(order.stripePaymentIntentId, "intent")}
                        className="text-stone-400 hover:text-stone-700 flex items-center gap-1 text-[11px]"
                        title="Copy Payment Intent ID"
                      >
                        {copiedKey === "intent" ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedKey === "intent" ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="font-mono text-[11px] text-stone-700 bg-stone-50 p-1.5 rounded border border-stone-200 break-all select-all">
                      {order.stripePaymentIntentId}
                    </p>
                  </div>
                )}

                {/* Refund Information */}
                {order.refund?.isRefunded && (
                  <div className="mt-3 p-3 bg-purple-50 rounded border border-purple-200">
                    <div className="flex items-center justify-between font-semibold text-purple-900 mb-1">
                      <span>Refund Processed</span>
                      <span className="font-mono">
                        {formatCurrency(order.refund.amount, order.currency)}
                      </span>
                    </div>
                    {order.refund.reason && (
                      <p className="text-purple-700 text-[11px]">
                        Reason: {order.refund.reason}
                      </p>
                    )}
                    {order.refund.refundedAt && (
                      <p className="text-purple-600 text-[11px] mt-0.5">
                        Date: {formatDate(order.refund.refundedAt)}
                      </p>
                    )}
                    {order.refund.stripeRefundId && (
                      <p className="font-mono text-[10px] text-purple-800 mt-1 truncate">
                        ID: {order.refund.stripeRefundId}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Financial Summary Breakdown */}
            <div className="bg-white rounded-lg border border-[#EAE6D8] shadow-sm p-6">
              <h2 className="text-base font-serif text-[#2C331E] font-semibold flex items-center gap-2 mb-4 pb-3 border-b border-stone-100">
                <FileText className="w-4 h-4 text-[#606B45]" />
                Financial Summary
              </h2>

              <div className="space-y-2.5 text-xs text-stone-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono text-stone-900">
                    {formatCurrency(order.subtotal, order.currency)}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span>Shipping Fee</span>
                  <span className="font-mono text-stone-900">
                    {order.shippingFee === 0
                      ? "Free"
                      : formatCurrency(order.shippingFee, order.currency)}
                  </span>
                </div>

                {order.tax > 0 && (
                  <div className="flex justify-between">
                    <span>Tax</span>
                    <span className="font-mono text-stone-900">
                      {formatCurrency(order.tax, order.currency)}
                    </span>
                  </div>
                )}

                {order.discount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount</span>
                    <span className="font-mono">
                      -{formatCurrency(order.discount, order.currency)}
                    </span>
                  </div>
                )}

                <div className="pt-3 border-t border-stone-200 flex justify-between items-baseline font-semibold text-stone-900">
                  <span className="text-sm">Grand Total</span>
                  <span className="font-mono text-lg text-[#2C331E]">
                    {formatCurrency(order.totalAmount, order.currency)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================ */}
      {/* UPDATE STATUS MODAL */}
      {/* ============================================================ */}
      {statusModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <h3 className="text-lg font-serif font-semibold text-[#2C331E]">
                Update Order Status
              </h3>
              <button
                onClick={() => setStatusModalOpen(false)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase mb-1">
                  New Order Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full text-sm border border-stone-300 rounded px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-[#606B45]"
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="returned">Returned</option>
                </select>
                <p className="text-[11px] text-stone-500 mt-1">
                  Current status: <strong className="capitalize">{order.orderStatus}</strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase mb-1">
                  Admin Note (Optional)
                </label>
                <textarea
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="e.g., Shipped via FedEx tracking #98234710..."
                  rows={3}
                  className="w-full text-xs border border-stone-300 rounded p-2.5 focus:outline-none focus:ring-1 focus:ring-[#606B45]"
                />
              </div>

              <div className="p-3 bg-amber-50 rounded border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Notice: Order status and payment status are strictly separated. Updating the order status will not modify payment status or charge/refund the customer.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setStatusModalOpen(false)}
                  className="px-4 py-2 border border-stone-300 text-stone-700 text-xs font-medium rounded hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingStatus || newStatus === order.orderStatus}
                  className="px-4 py-2 bg-[#606B45] text-white text-xs font-medium rounded hover:bg-[#414B30] disabled:opacity-50"
                >
                  {submittingStatus ? "Updating..." : "Save Status"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* PROCESS REFUND MODAL */}
      {/* ============================================================ */}
      {refundModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <h3 className="text-lg font-serif font-semibold text-[#2C331E] flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-purple-600" /> Process Refund
              </h3>
              <button
                onClick={() => setRefundModalOpen(false)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProcessRefund} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase mb-1">
                  Refund Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRefundType("full");
                      setRefundAmount((order.totalAmount - (order.refund?.amount || 0)).toFixed(2));
                    }}
                    className={`py-2 text-xs font-medium rounded border ${
                      refundType === "full"
                        ? "bg-purple-50 text-purple-800 border-purple-400 font-semibold"
                        : "border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    Full Refund
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRefundType("partial");
                      setRefundAmount("");
                    }}
                    className={`py-2 text-xs font-medium rounded border ${
                      refundType === "partial"
                        ? "bg-purple-50 text-purple-800 border-purple-400 font-semibold"
                        : "border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    Partial Refund
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase mb-1">
                  Refund Amount ({order.currency?.toUpperCase()})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={order.totalAmount - (order.refund?.amount || 0)}
                  disabled={refundType === "full"}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full text-sm border border-stone-300 rounded px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-purple-500 font-mono"
                  placeholder="0.00"
                  required
                />
                <p className="text-[11px] text-stone-500 mt-1">
                  Maximum refundable:{" "}
                  <strong>
                    {formatCurrency(
                      order.totalAmount - (order.refund?.amount || 0),
                      order.currency
                    )}
                  </strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase mb-1">
                  Reason for Refund
                </label>
                <textarea
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Customer return, item damaged in transit, etc."
                  rows={2}
                  className="w-full text-xs border border-stone-300 rounded p-2.5 focus:outline-none focus:ring-1 focus:ring-purple-500"
                  required
                />
              </div>

              <div className="p-3 bg-purple-50 rounded border border-purple-200 text-xs text-purple-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-purple-700" />
                <span>
                  {order.paymentMethod === "stripe"
                    ? "This will communicate directly with Stripe's server SDK to return funds to customer's payment method. This cannot be undone."
                    : "This will record a manual refund for Cash on Delivery in the order database."}
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setRefundModalOpen(false)}
                  className="px-4 py-2 border border-stone-300 text-stone-700 text-xs font-medium rounded hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRefund}
                  className="px-4 py-2 bg-purple-700 text-white text-xs font-medium rounded hover:bg-purple-800 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submittingRefund ? "Processing..." : "Authorize Refund"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* CANCEL ORDER MODAL */}
      {/* ============================================================ */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 mb-4">
              <h3 className="text-lg font-serif font-semibold text-red-700 flex items-center gap-2">
                <XCircle className="w-5 h-5" /> Cancel Order
              </h3>
              <button
                onClick={() => setCancelModalOpen(false)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCancelOrder} className="space-y-4">
              <p className="text-xs text-stone-600">
                Are you sure you want to cancel order <strong>{order.orderNumber}</strong>?
                Cancelling will automatically restore product inventory stock in MongoDB.
              </p>

              <div>
                <label className="block text-xs font-semibold text-stone-700 uppercase mb-1">
                  Reason for Cancellation
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Customer request, out of stock, payment problem, etc."
                  rows={3}
                  className="w-full text-xs border border-stone-300 rounded p-2.5 focus:outline-none focus:ring-1 focus:ring-red-500"
                  required
                />
              </div>

              <div className="p-3 bg-red-50 rounded border border-red-200 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  If this order was already paid, cancelling does not automatically refund the customer. You must separately issue a refund via the Process Refund button.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
                  className="px-4 py-2 border border-stone-300 text-stone-700 text-xs font-medium rounded hover:bg-stone-50"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={submittingCancel}
                  className="px-4 py-2 bg-red-600 text-white text-xs font-medium rounded hover:bg-red-700 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submittingCancel ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
