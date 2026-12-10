"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  CheckCircle,
  Package,
  ArrowRight,
  ShoppingBag,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, Badge, Button, Card } from "@/components/ui";
import { LoadingState } from "@/components/feedback";

export default function SuccessClient() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id");

  const { clearCart } = useCart();
  const { authFetch, isLoading: authLoading } = useAuth();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const orderRequestRef = useRef(null);
  const completedOrderIdRef = useRef(null);

  useEffect(() => {
    clearCart();

    let cancelled = false;
    const previousRequest = orderRequestRef.current;
    if (previousRequest && previousRequest.orderId !== orderId) {
      previousRequest.controller.abort();
      orderRequestRef.current = null;
      completedOrderIdRef.current = null;
    }

    if (authLoading) {
      setLoading(true);
      return () => {
        cancelled = true;
      };
    }

    if (!orderId) {
      setOrder(null);
      setError("Order reference is missing. Please check your orders.");
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    if (completedOrderIdRef.current === orderId) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setLoading(true);
    setError(null);

    let request = orderRequestRef.current;
    if (!request || request.orderId !== orderId) {
      const controller = new AbortController();
      request = {
        orderId,
        controller,
        subscribers: 0,
        settled: false,
        promise: null,
      };
      request.promise = (async () => {
        const res = await authFetch(`/api/orders/${orderId}`, {
          signal: controller.signal,
        });
        const data = await res.json();

        if (res.ok && data.success && data.order) {
          return { order: data.order };
        }

        return {
          error: data.error || "Could not retrieve order details",
        };
      })();
      orderRequestRef.current = request;
      request.promise.then(
        (result) => {
          request.settled = true;
          if (result.error && orderRequestRef.current === request) {
            orderRequestRef.current = null;
          }
        },
        () => {
          request.settled = true;
          if (orderRequestRef.current === request) {
            orderRequestRef.current = null;
          }
        },
      );
    }

    request.subscribers += 1;

    async function fetchOrderDetails() {
      try {
        const result = await request.promise;
        if (cancelled) return;

        if (result.order) {
          completedOrderIdRef.current = orderId;
          setOrder(result.order);
          setError(null);
        } else {
          setOrder(null);
          setError(result.error);
        }
      } catch (err) {
        if (cancelled || err?.name === "AbortError") return;
        setOrder(null);
        setError(err.message || "Failed to load order");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchOrderDetails();

    return () => {
      cancelled = true;
      request.subscribers -= 1;
      queueMicrotask(() => {
        if (
          request.subscribers === 0 &&
          !request.settled &&
          orderRequestRef.current === request
        ) {
          request.controller.abort();
          orderRequestRef.current = null;
        }
      });
    };
  }, [authFetch, authLoading, clearCart, orderId]);

  useEffect(() => {
    if (
      !orderId ||
      authLoading ||
      order?.paymentMethod !== "stripe" ||
      order.paymentStatus !== "pending"
    ) {
      return;
    }

    let active = true;
    let timeout;
    const refreshPaymentStatus = async () => {
      try {
        const res = await authFetch(`/api/orders/${orderId}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data.success || !data.order) {
          throw new Error(data.error || "Could not refresh payment status");
        }
        if (active) {
          setOrder(data.order);
          setError(null);
        }
      } catch (err) {
        if (active) {
          console.error("Error refreshing checkout payment status:", err);
        }
      } finally {
        if (active) timeout = setTimeout(refreshPaymentStatus, 4000);
      }
    };

    timeout = setTimeout(refreshPaymentStatus, 4000);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [authFetch, authLoading, orderId, order?.paymentMethod, order?.paymentStatus]);

  if (loading) {
    return (
      <LoadingState
        message="Verifying your payment and preparing your receipt..."
        className="min-h-[75vh] bg-[#F7F5EC]"
      />
    );
  }

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Success / Status Card Header */}
        <Card radius="xl" padding="lg" className="sm:p-10 text-center shadow-xs">
          <div className="w-18 h-18 bg-[#606B45] text-white rounded-full flex items-center justify-center mx-auto mb-5 shadow-sm">
            <CheckCircle className="w-10 h-10 stroke-[2.5]" />
          </div>

          <Badge
            variant={
              order?.paymentStatus === "paid"
                ? "success"
                : order?.paymentStatus === "failed"
                ? "danger"
                : "subtle"
            }
            size="md"
            className="uppercase tracking-wider mb-3"
            icon={<ShieldCheck className="w-3.5 h-3.5" />}
          >
            {order?.paymentStatus === "paid"
              ? "Payment Confirmed"
              : order?.paymentMethod === "cod"
              ? "Cash on Delivery Placed"
              : order?.paymentStatus === "failed"
              ? "Payment Not Completed"
              : "Order Received — Confirming Payment"}
          </Badge>

          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#292D22]">
            {order?.paymentStatus === "failed"
              ? "Payment Requires Attention"
              : "Thank You For Your Order!"}
          </h1>

          <p className="text-sm text-[#77796D] max-w-md mx-auto mt-2 leading-relaxed">
            {order?.paymentStatus === "paid"
              ? "Your payment has been confirmed via Stripe. We have received your order and are preparing it for delivery."
              : order?.paymentMethod === "cod"
              ? "Your Cash on Delivery order has been recorded and is queued for confirmation."
              : order?.paymentStatus === "failed"
              ? "Your payment was not captured. Please review your order status or place a new order."
              : "Your order has been received and we are awaiting payment confirmation from Stripe. Check your order status below shortly."}
          </p>

          {order && (
            <div className="mt-6 inline-flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-6 bg-[#F7F5EC] border border-[#EAE6D8] px-5 py-3 rounded-2xl text-xs">
              <span className="text-[#77796D]">
                Order Number: <strong className="text-[#292D22] font-mono">{order.orderNumber}</strong>
              </span>
              <span className="hidden sm:inline text-[#EAE6D8]">•</span>
              <span className="text-[#77796D]">
                Payment Status: <strong className="text-emerald-700 capitalize">{order.paymentStatus}</strong>
              </span>
            </div>
          )}
        </Card>

        {error && <Alert variant="warning">{error}</Alert>}

        {/* Order Details Preview */}
        {order && (
          <Card radius="xl" padding="lg" className="space-y-6 shadow-xs">
            <h2 className="text-base font-semibold text-[#292D22] flex items-center gap-2 pb-4 border-b border-[#EAE6D8]">
              <Package className="w-4 h-4 text-[#606B45]" />
              Order Summary
            </h2>

            {/* Items List */}
            <div className="divide-y divide-[#F7F5EC] space-y-3">
              {order.items?.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between pt-3 first:pt-0">
                  <div className="flex items-center gap-3">
                    {item.image ? (
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="56px"
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-[#F7F5EC] flex items-center justify-center text-[#77796D] shrink-0">
                        <ShoppingBag className="w-5 h-5" />
                      </div>
                    )}
                    <div>
                      <h3 className="text-xs sm:text-sm font-medium text-[#292D22] line-clamp-1">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-[#77796D] mt-0.5">
                        Qty: {item.quantity} • {item.size} / {item.color}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-[#292D22]">
                    ${item.subtotal?.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Shipping Address & Pricing Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#EAE6D8]">
              <div className="bg-[#F7F5EC]/60 rounded-2xl p-4 border border-[#EAE6D8]/80 text-xs space-y-1.5">
                <span className="font-semibold text-[#292D22] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#606B45]" />
                  Shipping Destination
                </span>
                <p className="text-[#292D22] font-medium">{order.shippingAddress?.fullName}</p>
                <p className="text-[#77796D]">{order.shippingAddress?.streetAddress}</p>
                <p className="text-[#77796D]">
                  {order.shippingAddress?.city}, {order.shippingAddress?.postalCode}
                </p>
                <p className="text-[#77796D]">Phone: {order.shippingAddress?.phone}</p>
              </div>

                <div className="bg-[#F7F5EC]/60 rounded-2xl p-4 border border-[#EAE6D8]/80 text-xs space-y-2">
                <div className="flex justify-between text-[#77796D]">
                  <span>Subtotal</span>
                  <span className="text-[#292D22] font-medium">${order.subtotal?.toFixed(2)}</span>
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
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount</span>
                    <span>-${order.discount?.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#77796D]">
                  <span>Shipping</span>
                  <span className="text-[#292D22] font-medium">
                    {order.shippingFee === 0 ? "FREE" : `$${order.shippingFee?.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-[#77796D]">
                  <span>Sales Tax</span>
                  <span className="text-[#292D22] font-medium">${order.tax?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#EAE6D8] font-bold text-sm text-[#292D22]">
                  <span>Total Paid</span>
                  <span className="text-[#606B45] font-heading text-base">${order.totalAmount?.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          {order && (
            <Button
              href={`/orders/${order._id}`}
              size="md"
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              className="w-full sm:w-auto"
            >
              Track Order Status
            </Button>
          )}
          <Button
            href="/orders"
            variant="outline"
            size="md"
            className="w-full sm:w-auto"
          >
            View All Orders
          </Button>
          <Button
            href="/products"
            variant="outline"
            size="md"
            className="w-full sm:w-auto text-[#77796D]"
          >
            Continue Shopping
          </Button>
        </div>
      </div>
    </div>
  );
}
