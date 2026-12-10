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
  CheckCircle2,
  Truck,
  AlertTriangle,
  XCircle,
  ShoppingBag,
  MessageSquare,
  Edit3,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { getOrderStatusMeta } from "@/lib/order-status";
import { Alert, Badge, Button, Card, FormField, Modal, Textarea } from "@/components/ui";
import { Container } from "@/components/layout";
import { ErrorState, LoadingState } from "@/components/feedback";
import { FormActions } from "@/components/forms";
import StarRating from "@/components/reviews/StarRating";
import ReviewFormModal from "@/components/reviews/ReviewFormModal";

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
  const [reviewModalTarget, setReviewModalTarget] = useState(null);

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

  const handleReviewSuccess = (savedReview) => {
    const productId = savedReview?.productId || reviewModalTarget?.productId;
    if (!productId) return;

    setOrder((prevOrder) =>
      prevOrder
        ? {
            ...prevOrder,
            items: (prevOrder.items || []).map((item) =>
              item.product === productId && item.canReview
                ? { ...item, existingReview: savedReview }
                : item,
            ),
          }
        : prevOrder,
    );
  };

  if (authLoading || (loading && !order)) {
    return (
      <LoadingState
        message="Loading order details..."
        className="min-h-[75vh] bg-[#F7F5EC]"
      />
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-[75vh] bg-[#F7F5EC]">
        <ErrorState
          title="Unable to load order"
          description={error || "The requested order could not be found."}
          action={
            <Button href="/orders" size="sm">
              Back to Orders
            </Button>
          }
        />
      </div>
    );
  }

  const isCancelled = order.orderStatus === "cancelled";
  const statusMeta = getOrderStatusMeta(order.orderStatus);
  const statusOrderMap = {
    pending: 0,
    confirmed: 1,
    processing: 2,
    shipped: 3,
    delivered: 4,
  };
  const currentStepIdx = statusOrderMap[order.orderStatus] ?? -1;
  const canCancel =
    ["pending", "confirmed"].includes(order.orderStatus) &&
    !["paid", "partially_refunded", "refunded"].includes(order.paymentStatus);

  const formattedDate = new Date(order.createdAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-8 sm:py-10">
      <Container size="md" className="space-y-6">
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
                <Badge
                  variant={statusMeta.variant}
                  size="md"
                  className="uppercase tracking-wider"
                >
                  {statusMeta.label}
                </Badge>
              </div>
              <p className="text-xs text-[#77796D] mt-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Placed on {formattedDate}
              </p>
            </div>

            {canCancel && (
              <Button
                variant="danger-outline"
                size="sm"
                onClick={() => setIsCancelModalOpen(true)}
                leftIcon={<XCircle className="w-3.5 h-3.5" />}
                className="self-start sm:self-auto"
              >
                Cancel Order
              </Button>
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
              <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between pt-4 first:pt-0 gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="relative w-16 aspect-[4/5] rounded-2xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#77796D]">
                        <ShoppingBag className="w-6 h-6" />
                      </div>
                    )}
                  </div>
                  <div>
                    {item.product ? (
                      <Link
                        href={`/products/${item.product}`}
                        className="text-xs sm:text-sm font-semibold text-[#292D22] hover:text-[#606B45] transition-colors"
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <h3 className="text-xs sm:text-sm font-semibold text-[#292D22]">
                        {item.name}
                      </h3>
                    )}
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

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  {item.canReview && (
                    <div className="flex items-center gap-2.5">
                      {item.existingReview ? (
                        <>
                          <StarRating
                            value={item.existingReview.rating}
                            size="xs"
                            showValue
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() =>
                              setReviewModalTarget({
                                productId: item.product,
                                productName: item.name,
                                existingReview: item.existingReview,
                              })
                            }
                            leftIcon={<Edit3 className="w-3 h-3" />}
                          >
                            Edit Review
                          </Button>
                        </>
                      ) : (
                        <Button
                          type="button"
                          size="xs"
                          onClick={() =>
                            setReviewModalTarget({
                              productId: item.product,
                              productName: item.name,
                              existingReview: null,
                            })
                          }
                          leftIcon={<MessageSquare className="w-3 h-3" />}
                        >
                          Write a Review
                        </Button>
                      )}
                    </div>
                  )}

                  <div className="text-right">
                    <span className="text-xs sm:text-sm font-semibold text-[#292D22]">
                      ${item.subtotal?.toFixed(2)}
                    </span>
                  </div>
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
              {order.coupon?.discountAmount > 0 && (
                <div className="flex justify-between text-[#606B45] font-medium">
                  <span>Coupon ({order.coupon.code})</span>
                  <span>-${order.coupon.discountAmount?.toFixed(2)}</span>
                </div>
              )}
              {order.coupon?.shippingDiscount > 0 && (
                <div className="flex justify-between text-[#606B45] font-medium">
                  <span>Shipping Discount</span>
                  <span>-${order.coupon.shippingDiscount?.toFixed(2)}</span>
                </div>
              )}
              {!order.coupon && order.discount > 0 && (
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
      </Container>

      {/* Cancellation Modal Dialog */}
      <Modal
        isOpen={isCancelModalOpen}
        onClose={() => !isCancelling && setIsCancelModalOpen(false)}
        size="md"
        title={`Cancel Order #${order.orderNumber}?`}
        description="This action is permanent and cannot be undone."
        icon={
          <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCancelOrder();
          }}
          className="space-y-4"
        >
          <FormField
            label="Reason for cancellation (optional)"
            htmlFor="customer-cancel-reason"
          >
            <Textarea
              id="customer-cancel-reason"
              size="sm"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Changed mind, wrong size, etc."
              className="resize-none bg-white"
            />
          </FormField>

          <FormActions
            cancelLabel="Keep Order"
            submitLabel={isCancelling ? "Cancelling..." : "Confirm Cancellation"}
            submitVariant="danger"
            isSubmitting={isCancelling}
            onCancel={() => setIsCancelModalOpen(false)}
          />
        </form>
      </Modal>

      <ReviewFormModal
        isOpen={Boolean(reviewModalTarget)}
        onClose={() => setReviewModalTarget(null)}
        productId={reviewModalTarget?.productId}
        productName={reviewModalTarget?.productName}
        existingReview={reviewModalTarget?.existingReview || null}
        onSuccess={handleReviewSuccess}
      />
    </div>
  );
}
