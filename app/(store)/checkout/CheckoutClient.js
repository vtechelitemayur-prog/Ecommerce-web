"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Lock,
  Check,
  CreditCard,
  Banknote,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, Badge, Button, Card, FormField, Input } from "@/components/ui";
import { Container, PageHeader } from "@/components/layout";
import { EmptyState, LoadingState } from "@/components/feedback";
import { QuantityStepper } from "@/components/forms";
import { getAvailableProductStock } from "@/utils/product-inventory";
import CouponSection from "@/components/cart/CouponSection";

export default function CheckoutClient() {
  const router = useRouter();
  const { user, isAuthenticated, authFetch } = useAuth();
  const {
    cartItems,
    cartTotal,
    clearCart,
    increaseQuantity,
    decreaseQuantity,
    removeFromCart,
    isLoaded,
    showToast,
    appliedCoupon,
    couponDiscount,
    couponShippingDiscount,
  } = useCart();

  const [address, setAddress] = useState({
    fullName: "",
    email: "",
    phone: "",
    streetAddress: "",
    city: "",
    postalCode: "",
  });

  const [errors, setErrors] = useState({});
  const [paymentMethod, setPaymentMethod] = useState("stripe");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const checkoutRequestRef = useRef({ fingerprint: "", id: "" });

  // Pre-fill user information if authenticated
  useEffect(() => {
    if (user) {
      setAddress((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  const shipping = cartTotal >= 150 || cartTotal === 0 ? 0 : 12.99;
  // Legacy VIP discount only applies when no coupon is used (backend mirrors this rule)
  const legacyDiscount = !appliedCoupon && cartTotal > 200 ? 25.0 : 0;
  const effectiveShipping = Math.max(0, shipping - couponShippingDiscount);
  const tax = (cartTotal - couponDiscount - legacyDiscount) * 0.08;
  const finalTotal = Math.max(
    0,
    cartTotal + effectiveShipping + tax - couponDiscount - legacyDiscount
  );

  const handleInputChange = (field, value) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError("");
  };

  const validate = () => {
    const newErrors = {};
    if (!address.fullName.trim()) newErrors.fullName = "Full name is required";
    if (!address.email.trim()) newErrors.email = "Email is required";
    if (!address.phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!/^[0-9+\s-]{8,20}$/.test(address.phone.trim())) {
      newErrors.phone = "Enter a valid phone number";
    }
    if (!address.streetAddress.trim())
      newErrors.streetAddress = "Street address is required";
    if (!address.city.trim()) newErrors.city = "City is required";
    if (!address.postalCode.trim())
      newErrors.postalCode = "Postal code is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");

    if (!validate()) return;

    if (!isAuthenticated) {
      showToast("Please sign in to proceed with checkout", "info", "Sign In Required");
      router.push("/login?redirect=/checkout");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        items: cartItems.map((item) => ({
          productId: item._id || item.id,
          productSlug: item.slug,
          productName: item.name,
          quantity: item.quantity,
          selectedSize: item.selectedSize || "Standard",
          selectedColor: item.selectedColor || "Standard",
        })),
        address,
        paymentMethod,
        couponCode: appliedCoupon?.code || undefined,
      };
      const requestFingerprint = JSON.stringify(payload);
      if (checkoutRequestRef.current.fingerprint !== requestFingerprint) {
        checkoutRequestRef.current = {
          fingerprint: requestFingerprint,
          id:
            globalThis.crypto?.randomUUID?.() ||
            `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        };
      }
      payload.checkoutRequestId = checkoutRequestRef.current.id;

      const res = await authFetch("/api/orders/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (res.status === 409) {
          checkoutRequestRef.current = { fingerprint: "", id: "" };
        }
        throw new Error(data.error || "Failed to create checkout session");
      }

      // If Stripe Checkout session was generated, redirect to Stripe
      if (data.checkoutUrl) {
        showToast("Redirecting to secure Stripe Checkout...", "info", "Payment Gateway");
        window.location.href = data.checkoutUrl;
      } else {
        // Fallback for COD or immediate confirmation
        clearCart();
        router.push(`/checkout/success?order_id=${data.orderId}`);
      }
    } catch (err) {
      console.error("Checkout submission error:", err);
      setSubmitError(err.message || "An unexpected error occurred during checkout");
      showToast(err.message || "Checkout failed", "error");
      setIsSubmitting(false);
    }
  };

  if (!isLoaded) {
    return <LoadingState fullScreen message="" />;
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[75vh] bg-[#F7F5EC] flex items-center justify-center px-4">
        <EmptyState
          className="max-w-md w-full p-8 sm:p-10"
          icon={<ShoppingBag className="w-7 h-7" />}
          title="Your bag is empty"
          description="Add products to your bag before proceeding to checkout."
          action={
            <Button href="/products" size="lg">
              Explore Collection
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5EC] pb-20">
      <PageHeader
        backHref="/cart"
        backLabel="Back to Bag"
        title="Checkout"
        actions={
          <Badge
            variant="subtle"
            size="md"
            className="text-[#606B45]"
            icon={<Lock className="w-3.5 h-3.5" />}
          >
            Secure SSL Checkout
          </Badge>
        }
      />

      {/* Main Content */}
      <Container as="form" onSubmit={handleSubmit} className="py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Shipping & Payment */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Shipping Information */}
            <Card padding="md">
              <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-[#F7F5EC]">
                <span className="w-7 h-7 rounded-full bg-[#606B45] text-white text-xs font-semibold flex items-center justify-center">
                  1
                </span>
                <h2 className="text-lg font-semibold text-[#292D22]">
                  Shipping Information
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Full Name"
                  htmlFor="checkout-fullName"
                  required
                  error={errors.fullName}
                >
                  <Input
                    id="checkout-fullName"
                    type="text"
                    value={address.fullName}
                    onChange={(e) => handleInputChange("fullName", e.target.value)}
                    placeholder="Mayur Sharma"
                    error={Boolean(errors.fullName)}
                  />
                </FormField>

                <FormField
                  label="Email Address"
                  htmlFor="checkout-email"
                  required
                  error={errors.email}
                >
                  <Input
                    id="checkout-email"
                    type="email"
                    value={address.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="you@example.com"
                    error={Boolean(errors.email)}
                  />
                </FormField>

                <FormField
                  label="Phone Number"
                  htmlFor="checkout-phone"
                  required
                  error={errors.phone}
                  className="sm:col-span-2"
                >
                  <Input
                    id="checkout-phone"
                    type="tel"
                    value={address.phone}
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    placeholder="+1 (503) 555-0192"
                    error={Boolean(errors.phone)}
                  />
                </FormField>

                <FormField
                  label="Street Address"
                  htmlFor="checkout-street"
                  required
                  error={errors.streetAddress}
                  className="sm:col-span-2"
                >
                  <Input
                    id="checkout-street"
                    type="text"
                    value={address.streetAddress}
                    onChange={(e) =>
                      handleInputChange("streetAddress", e.target.value)
                    }
                    placeholder="House no., Street, Apartment"
                    error={Boolean(errors.streetAddress)}
                  />
                </FormField>

                <FormField
                  label="City"
                  htmlFor="checkout-city"
                  required
                  error={errors.city}
                >
                  <Input
                    id="checkout-city"
                    type="text"
                    value={address.city}
                    onChange={(e) => handleInputChange("city", e.target.value)}
                    placeholder="Portland"
                    error={Boolean(errors.city)}
                  />
                </FormField>

                <FormField
                  label="Postal Code"
                  htmlFor="checkout-postal"
                  required
                  error={errors.postalCode}
                >
                  <Input
                    id="checkout-postal"
                    type="text"
                    value={address.postalCode}
                    onChange={(e) =>
                      handleInputChange("postalCode", e.target.value)
                    }
                    placeholder="97201"
                    error={Boolean(errors.postalCode)}
                  />
                </FormField>
              </div>
            </Card>

            {/* Step 2: Payment Method */}
            <Card padding="md">
              <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-[#F7F5EC]">
                <span className="w-7 h-7 rounded-full bg-[#606B45] text-white text-xs font-semibold flex items-center justify-center">
                  2
                </span>
                <h2 className="text-lg font-semibold text-[#292D22]">
                  Payment Method
                </h2>
              </div>

              <div className="space-y-3">
                {[
                  {
                    id: "stripe",
                    title: "Stripe Secure Checkout",
                    desc: "Credit / Debit Card, Apple Pay, Google Pay",
                    Icon: CreditCard,
                    badge: "Recommended",
                  },
                  {
                    id: "cod",
                    title: "Cash on Delivery",
                    desc: "Pay in cash upon doorstep delivery",
                    Icon: Banknote,
                  },
                ].map(({ id, title, desc, Icon, badge }) => (
                  <label
                    key={id}
                    className={`block p-4 rounded-xl border cursor-pointer transition-all ${
                      paymentMethod === id
                        ? "bg-[#F7F5EC]/70 border-[#606B45] shadow-2xs"
                        : "bg-white border-[#EAE6D8] hover:border-[#858E69]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="page_payment"
                          value={id}
                          checked={paymentMethod === id}
                          onChange={() => setPaymentMethod(id)}
                          className="accent-[#606B45]"
                        />
                        <div className="w-9 h-9 rounded-lg bg-[#EAE6D8] flex items-center justify-center text-[#414B30]">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-[#292D22]">
                              {title}
                            </p>
                            {badge && (
                              <Badge variant="primary" size="xs">
                                {badge}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-[#77796D]">{desc}</p>
                        </div>
                      </div>
                      {paymentMethod === id && (
                        <Check className="w-4 h-4 text-[#606B45]" />
                      )}
                    </div>
                  </label>
                ))}
              </div>

              {submitError && (
                <Alert variant="error" className="mt-4">
                  {submitError}
                </Alert>
              )}
            </Card>

            {/* Step 3: Coupon */}
            <Card padding="md">
              <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-[#F7F5EC]">
                <span className="w-7 h-7 rounded-full bg-[#606B45] text-white text-xs font-semibold flex items-center justify-center">
                  3
                </span>
                <h2 className="text-lg font-semibold text-[#292D22]">Coupon &amp; Offers</h2>
              </div>
              <CouponSection shippingFee={shipping} compact />
            </Card>
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5">
            <Card padding="md" className="shadow-sm sticky top-28">
              <h2 className="text-lg font-semibold text-[#292D22] mb-4 pb-3 border-b border-[#F7F5EC]">
                Order Summary
              </h2>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1 divide-y divide-[#F7F5EC] mb-5">
                {cartItems.map((item) => (
                  <div
                    key={item.cartKey || item.id}
                    className="flex items-center gap-3 pt-3 first:pt-0"
                  >
                    <div className="relative w-14 h-16 rounded-lg overflow-hidden bg-[#EAE6D8] shrink-0">
                      <Image
                        src={item.image || item.images?.[0] || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80"}
                        alt={item.name || "Product"}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[#292D22] truncate">
                        {item.name || "Item"}
                      </p>
                      <p className="text-[11px] text-[#77796D]">
                        {item.selectedSize ? `${item.selectedSize} • ` : ""}$
                        {(item.price || 0).toFixed(2)}
                      </p>
                      <QuantityStepper
                        size="xs"
                        className="mt-1"
                        value={item.quantity}
                        onDecrease={() => decreaseQuantity(item.cartKey || item.id)}
                        onIncrease={() => increaseQuantity(item.cartKey || item.id)}
                        max={getAvailableProductStock(
                          item,
                          item.selectedSize,
                          item.selectedColor,
                        )}
                        onRemove={() => removeFromCart(item.cartKey || item.id)}
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#292D22]">
                      ${(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 text-sm border-t border-[#EAE6D8] pt-4">
                <div className="flex justify-between text-[#77796D]">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#292D22]">
                    ${cartTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[#77796D]">
                  <span>Shipping</span>
                  <span
                    className={
                      effectiveShipping === 0
                        ? "text-[#606B45] font-medium"
                        : "text-[#292D22] font-medium"
                    }
                  >
                    {effectiveShipping === 0 ? "FREE" : `$${effectiveShipping.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-[#77796D]">
                  <span>Tax (8%)</span>
                  <span className="font-medium text-[#292D22]">
                    ${tax.toFixed(2)}
                  </span>
                </div>
                {legacyDiscount > 0 && (
                  <div className="flex justify-between text-[#606B45] font-medium">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> VIP Order Discount
                    </span>
                    <span>-${legacyDiscount.toFixed(2)}</span>
                  </div>
                )}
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
                <div className="flex justify-between items-baseline pt-3 border-t border-[#EAE6D8]">
                  <span className="font-semibold text-[#292D22]">
                    Total Payable
                  </span>
                  <span className="font-heading text-2xl font-bold text-[#606B45]">
                    ${finalTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                fullWidth
                loading={isSubmitting}
                leftIcon={<Lock className="w-4 h-4" />}
                className="mt-6 shadow-sm"
              >
                {isSubmitting
                  ? "Confirming Order..."
                  : `Complete Order • $${finalTotal.toFixed(2)}`}
              </Button>

              <p className="text-[11px] text-center text-[#77796D] mt-3 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#606B45]" />
                Encrypted demo checkout — No real charge occurs
              </p>
            </Card>
          </div>
        </div>
      </Container>
    </div>
  );
}
