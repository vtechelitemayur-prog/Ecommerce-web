"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  CheckCircle,
  Package,
  ArrowRight,
  ShoppingBag,
  MapPin,
  Clock,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";

export default function SuccessClient() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id");
  const sessionId = searchParams.get("session_id");

  const { clearCart } = useCart();
  const { authFetch } = useAuth();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Clear cart immediately on arriving at verified success page
    clearCart();

    async function fetchOrderDetails() {
      if (!orderId) {
        setLoading(false);
        return;
      }

      try {
        const res = await authFetch(`/api/orders/${orderId}`);
        const data = await res.json();

        if (res.ok && data.success && data.order) {
          setOrder(data.order);
        } else {
          setError(data.error || "Could not retrieve order details");
        }
      } catch (err) {
        setError(err.message || "Failed to load order");
      } finally {
        setLoading(false);
      }
    }

    fetchOrderDetails();
  }, [orderId, clearCart, authFetch]);

  if (loading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center bg-[#F7F5EC] px-4">
        <div className="w-10 h-10 border-3 border-[#606B45] border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm text-[#77796D] font-medium">Verifying your payment and preparing your receipt...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Success Card Header */}
        <div className="bg-white rounded-3xl border border-[#EAE6D8] p-8 sm:p-10 text-center shadow-xs">
          <div className="w-18 h-18 bg-[#606B45] text-white rounded-full flex items-center justify-center mx-auto mb-5 shadow-sm">
            <CheckCircle className="w-10 h-10 stroke-[2.5]" />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wider uppercase bg-[#F7F5EC] border border-[#EAE6D8] text-[#606B45] mb-3">
            <ShieldCheck className="w-3.5 h-3.5" />
            Payment Authorized & Confirmed
          </span>

          <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#292D22]">
            Thank You For Your Order!
          </h1>

          <p className="text-sm text-[#77796D] max-w-md mx-auto mt-2 leading-relaxed">
            Your payment has been securely processed with Stripe. We have received your order and are preparing it for delivery.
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
        </div>

        {/* Order Details Preview */}
        {order && (
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 space-y-6 shadow-xs">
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
                {order.discount > 0 && (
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
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          {order && (
            <Link
              href={`/orders/${order._id}`}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#606B45] hover:bg-[#414B30] text-white text-xs font-semibold text-center transition-colors shadow-xs flex items-center justify-center gap-2"
            >
              Track Order Status <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
          <Link
            href="/orders"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-[#F7F5EC] border border-[#EAE6D8] text-[#292D22] text-xs font-semibold text-center transition-colors"
          >
            View All Orders
          </Link>
          <Link
            href="/products"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-[#F7F5EC] border border-[#EAE6D8] text-[#77796D] hover:text-[#292D22] text-xs font-medium text-center transition-colors"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
