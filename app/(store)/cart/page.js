"use client";

import { useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  Trash2,
  ShoppingCart,
  ShieldCheck,
  Truck,
  RefreshCw,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import CartItem from "@/components/cart/CartItem";

function CartContent() {
  const { cartItems, clearCart, cartTotal, isLoaded, openCheckout, showToast } =
    useCart();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams?.get("checkout") === "true") {
      openCheckout();
    }
  }, [searchParams, openCheckout]);

  const shipping = cartTotal >= 150 ? 0 : 12.99;
  const tax = cartTotal * 0.08;
  const total = cartTotal + shipping + tax;
  const freeShippingProgress = Math.min(100, (cartTotal / 150) * 100);

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#F7F5EC] flex items-center justify-center px-4">
        <div className="animate-spin w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full" />
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[75vh] bg-[#F7F5EC] flex items-center justify-center px-4">
        <div className="mp-card p-8 sm:p-12 text-center max-w-md w-full">
          <div className="w-20 h-20 bg-[#F7F5EC] border border-[#EAE6D8] rounded-full flex items-center justify-center mx-auto mb-5">
            <ShoppingCart className="w-9 h-9 text-[#858E69]" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#292D22] mb-2">
            Your bag is empty
          </h1>
          <p className="text-[#77796D] text-sm mb-7 leading-relaxed">
            Looks like you haven&apos;t added any pieces yet. Explore our latest curated collection to get started.
          </p>
          <Link
            href="/products"
            className="mp-btn-primary inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm"
          >
            <ShoppingBag className="w-4 h-4" />
            Start Shopping
          </Link>
        </div>
      </div>
    );
  }

  const totalItems = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F7F5EC] pb-16">
      {/* Page Header */}
      <div className="bg-white border-b border-[#EAE6D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77796D] hover:text-[#292D22] transition-colors mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Continue Shopping
          </Link>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold text-[#292D22]">
                Shopping Bag
              </h1>
              <p className="text-[#77796D] text-sm mt-1">
                {totalItems} item{totalItems !== 1 ? "s" : ""} ready for checkout
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearCart();
                showToast("Shopping bag cleared", "info");
              }}
              className="flex items-center gap-1.5 text-xs font-medium text-[#77796D] hover:text-red-500 transition-colors px-3.5 py-2 rounded-xl border border-[#EAE6D8] hover:border-red-200 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Bag
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            {cartItems.map((item) => (
              <CartItem key={item.cartKey || item.id} item={item} />
            ))}
          </div>

          {/* Order Summary Card */}
          <div className="lg:col-span-4">
            <div className="bg-white rounded-2xl border border-[#EAE6D8] shadow-sm p-6 sticky top-28">
              <h2 className="text-lg font-semibold text-[#292D22] mb-4">
                Order Summary
              </h2>

              {/* Free Shipping Progress Bar */}
              <div className="bg-[#F7F5EC] border border-[#EAE6D8] rounded-xl p-3.5 mb-5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-[#292D22]">
                    {shipping === 0
                      ? "Complimentary shipping unlocked!"
                      : `Add $${(150 - cartTotal).toFixed(2)} for free shipping`}
                  </span>
                  <span className="font-semibold text-[#606B45]">
                    {Math.round(freeShippingProgress)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#EAE6D8] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#606B45] rounded-full transition-all duration-300"
                    style={{ width: `${freeShippingProgress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-[#77796D]">
                  <span>Subtotal ({totalItems} items)</span>
                  <span className="font-medium text-[#292D22]">
                    ${cartTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[#77796D]">
                  <span>Estimated Shipping</span>
                  <span
                    className={`font-medium ${
                      shipping === 0 ? "text-[#606B45]" : "text-[#292D22]"
                    }`}
                  >
                    {shipping === 0 ? "FREE" : `$${shipping.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-[#77796D]">
                  <span>Estimated Tax (8%)</span>
                  <span className="font-medium text-[#292D22]">
                    ${tax.toFixed(2)}
                  </span>
                </div>

                <div className="border-t border-[#EAE6D8] pt-3.5 mt-3.5">
                  <div className="flex justify-between items-baseline">
                    <span className="font-semibold text-base text-[#292D22]">
                      Estimated Total
                    </span>
                    <span className="font-heading font-bold text-xl text-[#292D22]">
                      ${total.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-2.5">
                <Link
                  href="/checkout"
                  className="mp-btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2 shadow-sm"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={openCheckout}
                  className="mp-btn-outline w-full py-3 text-xs flex items-center justify-center gap-2"
                >
                  Quick Checkout Drawer
                </button>
              </div>

              {/* Trust Guarantees */}
              <div className="mt-6 pt-5 border-t border-[#EAE6D8] space-y-2.5">
                <div className="flex items-center gap-2.5 text-xs text-[#77796D]">
                  <ShieldCheck className="w-4 h-4 text-[#606B45] shrink-0" />
                  <span>256-bit SSL encrypted secure checkout</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-[#77796D]">
                  <Truck className="w-4 h-4 text-[#606B45] shrink-0" />
                  <span>Free express shipping on orders over $150</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-[#77796D]">
                  <RefreshCw className="w-4 h-4 text-[#606B45] shrink-0" />
                  <span>30-day complimentary returns & exchanges</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F5EC] flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full" />
        </div>
      }
    >
      <CartContent />
    </Suspense>
  );
}
