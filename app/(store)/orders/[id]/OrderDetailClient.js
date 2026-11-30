"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Package,
  Calendar,
  CreditCard,
  MapPin,
  Clock,
  CheckCircle2,
  Truck,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  ShoppingBag,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

const TRACKING_STEPS = [
  { key: "pending", label: "Placed", desc: "Awaiting payment" },
  { key: "confirmed", label: "Confirmed", desc: "Payment received" },
  { key: "processing", label: "Processing", desc: "Preparing for dispatch" },
  { key: "shipped", label: "Shipped", desc: "In transit" },
  { key: "delivered", label: "Delivered", desc: "Package delivered" },
];

export default function OrderDetailClient({ params }) {
  const unwrappedParams = use(params);
  const orderId = unwrappedParams.id;

  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, authFetch } = useAuth();
  const { showToast } = useCart();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Cancellation modal state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push(`/login?redirect=/orders/${orderId}`);
    }
  }, [authLoading, isAuthenticated, router, orderId]);

  useEffect(() => {
    async function fetchOrder() {
      if (!isAuthenticated) return;
      setLoading(true);
      try {
        const res = await authFetch(`/api/orders/${orderId}`);
        const data = await res.json();

        if (res.ok && data.success) {
          setOrder(data.order);
        } else {
          setError(data.error || "Order not found");
        }
      } catch (err) {
        setError(err.message || "Failed to load order");
      } finally {
        setLoading(false);
      }
    }

    fetchOrder();
  }, [isAuthenticated, orderId, authFetch]);

  const handleCancelOrder = async () => {
    setIsCancelling(true);
    try {
      const res = await authFetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setOrder(data.order);
        setIsCancelModalOpen(false);
        showToast("Your order has been cancelled successfully.", "info", "Order Cancelled");
      } else {
        showToast(data.error || "Could not cancel order", "error");
      }
    } catch (err) {
      showToast(err.message || "Failed to cancel order", "error");
    } finally {
      setIsCancelling(false);
    }
  };

  if (authLoading || (loading && !order)) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#77796D]">Loading order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC] px-4">
        <div className="bg-white rounded-3xl border border-[#EAE6D8] p-8 max-w-md w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-[#292D22]">Unable to load order</h2>
          <p className="text-xs text-[#77796D]">{error || "The requested order could not be found."}</p>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#606B45] text-white text-xs font-semibold hover:bg-[#414B30] transition-colors"
          >
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  const isCancelled = order.orderStatus === "cancelled";
  const statusOrderMap = {
    pending: 0,
    confirmed: 1,
    processing: 2,
    shipped: 3,
    delivered: 4,
  };
  const currentStepIdx = statusOrderMap[order.orderStatus] ?? -1;
  const canCancel = ["pending", "confirmed"].includes(order.orderStatus);

  const formattedDate = new Date(order.createdAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Navigation & Header */}
        <div className="space-y-3">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77796D] hover:text-[#292D22] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Orders
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#292D22]">
                  Order {order.orderNumber}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
                    isCancelled
                      ? "bg-red-50 text-red-700 border border-red-200"
                      : order.orderStatus === "delivered"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-[#F7F5EC] text-[#606B45] border border-[#EAE6D8]"
                  }`}
                >
                  {order.orderStatus}
                </span>
              </div>
              <p className="text-xs text-[#77796D] mt-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Placed on {formattedDate}
              </p>
            </div>

            {canCancel && (
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-200 hover:border-red-400 bg-white hover:bg-red-50/50 text-xs font-semibold text-red-600 transition-colors self-start sm:self-auto"
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel Order
              </button>
            )}
          </div>
        </div>

        {/* Tracking Stepper */}
        {!isCancelled ? (
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-xs space-y-6">
            <h2 className="text-sm font-semibold text-[#292D22] flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#606B45]" /> Delivery Progress
            </h2>

            <div className="relative">
              <div className="hidden sm:block absolute top-1/2 left-0 right-0 h-1 bg-[#F7F5EC] -translate-y-1/2 z-0">
                <div
                  className="h-full bg-[#606B45] transition-all duration-500"
                  style={{
                    width: `${Math.max(0, Math.min(100, (currentStepIdx / (TRACKING_STEPS.length - 1)) * 100))}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 relative z-10">
                {TRACKING_STEPS.map((step, idx) => {
                  const isDone = idx <= currentStepIdx;
                  const isCurrent = idx === currentStepIdx;

                  return (
                    <div
                      key={step.key}
                      className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2"
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-semibold text-xs transition-all ${
                          isDone
                            ? "bg-[#606B45] text-white shadow-xs"
                            : "bg-[#F7F5EC] text-[#77796D] border border-[#EAE6D8]"
                        } ${isCurrent ? "ring-4 ring-[#606B45]/20" : ""}`}
                      >
                        {isDone ? <CheckCircle2 className="w-4 h-4 stroke-[2.5]" /> : idx + 1}
                      </div>
                      <div className="text-left sm:text-center">
                        <p
                          className={`text-xs font-semibold ${
                            isDone ? "text-[#292D22]" : "text-[#77796D]"
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="text-[10px] text-[#77796D] hidden sm:block">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-red-50/70 border border-red-200 rounded-3xl p-6 shadow-xs flex items-start gap-3">
            <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <h3 className="font-semibold text-red-900">This order has been cancelled</h3>
              <p className="text-red-700">
                {order.cancellation?.reason || "Cancelled per request."}{" "}
                {order.refund?.isRefunded &&
                  `A refund of $${order.refund.amount?.toFixed(2)} was credited to your original payment method.`}
              </p>
            </div>
          </div>
        )}

        {/* Order Items Table */}
        <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-xs space-y-5">
          <h2 className="text-base font-semibold text-[#292D22] flex items-center gap-2 pb-4 border-b border-[#EAE6D8]">
            <Package className="w-4 h-4 text-[#606B45]" /> Ordered Items ({order.items?.length || 0})
          </h2>

          <div className="divide-y divide-[#F7F5EC] space-y-4">
            {order.items?.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between pt-4 first:pt-0 gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#77796D]">
                        <ShoppingBag className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-semibold text-[#292D22]">
                      {item.name}
                    </h3>
                    <div className="flex items-center gap-2 text-[11px] text-[#77796D] mt-0.5 flex-wrap">
                      <span>Size: {item.size}</span>
                      <span>•</span>
                      <span>Color: {item.color}</span>
                      {item.sku && (
                        <>
                          <span>•</span>
                          <span className="font-mono">SKU: {item.sku}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-[#606B45] font-medium mt-1">
                      ${item.price?.toFixed(2)} × {item.quantity}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs sm:text-sm font-semibold text-[#292D22]">
                    ${item.subtotal?.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Shipping & Financial Breakdown Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 shadow-xs space-y-4">
            <h3 className="text-xs font-semibold text-[#292D22] flex items-center gap-2 uppercase tracking-wider pb-3 border-b border-[#F7F5EC]">
              <MapPin className="w-3.5 h-3.5 text-[#606B45]" /> Shipping Destination
            </h3>
            <div className="text-xs text-[#77796D] space-y-1">
              <p className="font-semibold text-[#292D22] text-sm">
                {order.shippingAddress?.fullName}
              </p>
              <p>{order.shippingAddress?.streetAddress}</p>
              <p>
                {order.shippingAddress?.city}, {order.shippingAddress?.state}{" "}
                {order.shippingAddress?.postalCode}
              </p>
              <p>{order.shippingAddress?.country || "United States"}</p>
              <p className="pt-2 text-[#292D22]">
                <strong className="text-[#77796D]">Phone:</strong> {order.shippingAddress?.phone}
              </p>
              <p className="text-[#292D22]">
                <strong className="text-[#77796D]">Email:</strong> {order.shippingAddress?.email}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 shadow-xs space-y-4">
            <h3 className="text-xs font-semibold text-[#292D22] flex items-center gap-2 uppercase tracking-wider pb-3 border-b border-[#F7F5EC]">
              <CreditCard className="w-3.5 h-3.5 text-[#606B45]" /> Payment Breakdown
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-[#77796D]">
                <span>Payment Method</span>
                <span className="font-medium text-[#292D22] capitalize">
                  {order.paymentMethod === "stripe" ? "Stripe Checkout" : order.paymentMethod}
                </span>
              </div>
              <div className="flex justify-between text-[#77796D]">
                <span>Payment Status</span>
                <span
                  className={`font-semibold capitalize ${
                    order.paymentStatus === "paid"
                      ? "text-emerald-700"
                      : order.paymentStatus === "refunded"
                      ? "text-purple-700"
                      : "text-amber-700"
                  }`}
                >
                  {order.paymentStatus}
                </span>
              </div>

              <div className="pt-2 border-t border-[#F7F5EC] flex justify-between text-[#77796D]">
                <span>Items Subtotal</span>
                <span className="font-medium text-[#292D22]">${order.subtotal?.toFixed(2)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Special Discount</span>
                  <span>-${order.discount?.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#77796D]">
                <span>Shipping & Delivery</span>
                <span className="font-medium text-[#292D22]">
                  {order.shippingFee === 0 ? "FREE" : `$${order.shippingFee?.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between text-[#77796D]">
                <span>Estimated Tax (8%)</span>
                <span className="font-medium text-[#292D22]">${order.tax?.toFixed(2)}</span>
              </div>
              <div className="pt-2 border-t border-[#EAE6D8] flex justify-between font-bold text-sm text-[#292D22]">
                <span>Total Amount</span>
                <span className="text-[#606B45] font-heading text-lg">
                  ${order.totalAmount?.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cancellation Modal Dialog */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292D22]/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#292D22]">Cancel Order #{order.orderNumber}?</h3>
                <p className="text-xs text-[#77796D]">
                  This action is permanent and cannot be undone.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                Reason for cancellation (optional):
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Changed mind, wrong size, etc."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE6D8] text-xs focus:outline-none focus:border-[#606B45] resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                disabled={isCancelling}
                className="px-4 py-2.5 rounded-xl border border-[#EAE6D8] text-xs font-semibold text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={handleCancelOrder}
                disabled={isCancelling}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                {isCancelling ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
