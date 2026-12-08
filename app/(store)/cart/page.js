"use client";

import { useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  ShoppingBag,
  ArrowRight,
  Trash2,
  ShoppingCart,
  ShieldCheck,
  Truck,
  RefreshCw,
  Tag,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import CartItem from "@/components/cart/CartItem";
import CouponSection from "@/components/cart/CouponSection";
import { Button, Card, Progress } from "@/components/ui";
import { Container, PageHeader } from "@/components/layout";
import { EmptyState, LoadingState } from "@/components/feedback";

function CartContent() {
  const { cartItems, clearCart, cartTotal, isLoaded, openCheckout, showToast, couponDiscount, couponShippingDiscount, appliedCoupon } =
    useCart();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams?.get("checkout") === "true") {
      openCheckout();
    }
  }, [searchParams, openCheckout]);

  const shipping = cartTotal >= 150 ? 0 : 12.99;
  const effectiveShipping = Math.max(0, shipping - couponShippingDiscount);
  const tax = (cartTotal - couponDiscount) * 0.08;
  const total = Math.max(0, cartTotal - couponDiscount + effectiveShipping + tax);
  const freeShippingProgress = Math.min(100, (cartTotal / 150) * 100);

  if (!isLoaded) {
    return <LoadingState fullScreen message="" />;
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[75vh] bg-[#F7F5EC] flex items-center justify-center px-4">
        <EmptyState
          className="max-w-md w-full p-8 sm:p-12"
          icon={<ShoppingCart className="w-8 h-8" />}
          title="Your bag is empty"
          description="Looks like you haven't added any pieces yet. Explore our latest curated collection to get started."
          action={
            <Button
              href="/products"
              size="lg"
              leftIcon={<ShoppingBag className="w-4 h-4" />}
            >
              Start Shopping
            </Button>
          }
        />
      </div>
    );
  }

  const totalItems = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#F7F5EC] pb-16">
      <PageHeader
        backHref="/products"
        backLabel="Continue Shopping"
        title="Shopping Bag"
        subtitle={`${totalItems} item${totalItems !== 1 ? "s" : ""} ready for checkout`}
        actions={
          <Button
            variant="danger-outline"
            size="sm"
            onClick={() => {
              clearCart();
              showToast("Shopping bag cleared", "info");
            }}
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          >
            Clear Bag
          </Button>
        }
      />

      <Container className="py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            {cartItems.map((item) => (
              <CartItem key={item.cartKey || item.id} item={item} />
            ))}
          </div>

          {/* Order Summary Card */}
          <div className="lg:col-span-4">
            <Card padding="md" className="shadow-sm sticky top-28">
              <h2 className="text-lg font-semibold text-[#292D22] mb-4">
                Order Summary
              </h2>

              {/* Free Shipping Progress Bar */}
              <div className="bg-[#F7F5EC] border border-[#EAE6D8] rounded-xl p-3.5 mb-5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-[#292D22]">
                    {effectiveShipping === 0
                      ? "Complimentary shipping unlocked!"
                      : `Add $${(150 - cartTotal).toFixed(2)} for free shipping`}
                  </span>
                  <span className="font-semibold text-[#606B45]">
                    {Math.round(freeShippingProgress)}%
                  </span>
                </div>
                <Progress
                  value={freeShippingProgress}
                  label="Free shipping threshold progress"
                />
              </div>

              {/* Coupon Section */}
              <CouponSection shippingFee={shipping} />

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
                      effectiveShipping === 0 ? "text-[#606B45]" : "text-[#292D22]"
                    }`}
                  >
                    {effectiveShipping === 0 ? "FREE" : `$${effectiveShipping.toFixed(2)}`}
                  </span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-[#606B45] font-medium">
                    <span className="flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5" /> Coupon ({appliedCoupon?.code})
                    </span>
                    <span>-${couponDiscount.toFixed(2)}</span>
                  </div>
                )}
                {couponShippingDiscount > 0 && shipping > 0 && (
                  <div className="flex justify-between text-[#606B45] font-medium">
                    <span>Shipping Discount</span>
                    <span>-${couponShippingDiscount.toFixed(2)}</span>
                  </div>
                )}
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
                <Button
                  href="/checkout"
                  size="lg"
                  fullWidth
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Proceed to Checkout
                </Button>

                <Button
                  variant="outline"
                  size="md"
                  fullWidth
                  onClick={openCheckout}
                >
                  Quick Checkout Drawer
                </Button>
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
            </Card>
          </div>
        </div>
      </Container>
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <CartContent />
    </Suspense>
  );
}
