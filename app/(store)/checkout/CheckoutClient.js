"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Lock,
  Check,
  CreditCard,
  Banknote,
  ShieldCheck,
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";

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
  const discount = cartTotal > 200 ? 25.0 : 0;
  const tax = cartTotal * 0.08;
  const finalTotal = Math.max(0, cartTotal + shipping + tax - discount);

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
          quantity: item.quantity,
          selectedSize: item.selectedSize || "Standard",
          selectedColor: item.selectedColor || "Standard",
        })),
        address,
        paymentMethod,
      };

      const res = await authFetch("/api/orders/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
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
    return (
      <div className="min-h-screen bg-[#F7F5EC] flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full" />
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[75vh] bg-[#F7F5EC] flex items-center justify-center px-4">
        <div className="mp-card p-8 sm:p-10 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-[#F7F5EC] border border-[#EAE6D8] rounded-full flex items-center justify-center mx-auto mb-4 text-[#858E69]">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-semibold text-[#292D22] mb-2">
            Your bag is empty
          </h1>
          <p className="text-sm text-[#77796D] mb-6">
            Add products to your bag before proceeding to checkout.
          </p>
          <Link href="/products" className="mp-btn-primary inline-block px-7 py-3 text-sm">
            Explore Collection
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5EC] pb-20">
      {/* Header */}
      <div className="bg-white border-b border-[#EAE6D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77796D] hover:text-[#292D22] mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Bag
          </Link>
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-semibold text-[#292D22]">Checkout</h1>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606B45] bg-[#F7F5EC] border border-[#EAE6D8] px-3 py-1 rounded-full">
              <Lock className="w-3.5 h-3.5" /> Secure SSL Checkout
            </span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <form
        onSubmit={handleSubmit}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Shipping & Payment */}
          <div className="lg:col-span-7 space-y-6">
            {/* Step 1: Shipping Information */}
            <div className="bg-white border border-[#EAE6D8] rounded-2xl p-6 shadow-2xs">
              <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-[#F7F5EC]">
                <span className="w-7 h-7 rounded-full bg-[#606B45] text-white text-xs font-semibold flex items-center justify-center">
                  1
                </span>
                <h2 className="text-lg font-semibold text-[#292D22]">
                  Shipping Information
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={address.fullName}
                    onChange={(e) => handleInputChange("fullName", e.target.value)}
                    placeholder="Mayur Sharma"
                    className={`mp-input px-3.5 py-2.5 ${
                      errors.fullName ? "border-red-500" : ""
                    }`}
                  />
                  {errors.fullName && (
                    <p className="text-[11px] text-red-500 mt-1">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={address.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="you@example.com"
                    className={`mp-input px-3.5 py-2.5 ${
                      errors.email ? "border-red-500" : ""
                    }`}
                  />
                  {errors.email && (
                    <p className="text-[11px] text-red-500 mt-1">{errors.email}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={address.phone}
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    placeholder="+1 (503) 555-0192"
                    className={`mp-input px-3.5 py-2.5 ${
                      errors.phone ? "border-red-500" : ""
                    }`}
                  />
                  {errors.phone && (
                    <p className="text-[11px] text-red-500 mt-1">{errors.phone}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    value={address.streetAddress}
                    onChange={(e) =>
                      handleInputChange("streetAddress", e.target.value)
                    }
                    placeholder="House no., Street, Apartment"
                    className={`mp-input px-3.5 py-2.5 ${
                      errors.streetAddress ? "border-red-500" : ""
                    }`}
                  />
                  {errors.streetAddress && (
                    <p className="text-[11px] text-red-500 mt-1">
                      {errors.streetAddress}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                    City *
                  </label>
                  <input
                    type="text"
                    value={address.city}
                    onChange={(e) => handleInputChange("city", e.target.value)}
                    placeholder="Portland"
                    className={`mp-input px-3.5 py-2.5 ${
                      errors.city ? "border-red-500" : ""
                    }`}
                  />
                  {errors.city && (
                    <p className="text-[11px] text-red-500 mt-1">{errors.city}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                    Postal Code *
                  </label>
                  <input
                    type="text"
                    value={address.postalCode}
                    onChange={(e) =>
                      handleInputChange("postalCode", e.target.value)
                    }
                    placeholder="97201"
                    className={`mp-input px-3.5 py-2.5 ${
                      errors.postalCode ? "border-red-500" : ""
                    }`}
                  />
                  {errors.postalCode && (
                    <p className="text-[11px] text-red-500 mt-1">
                      {errors.postalCode}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Step 2: Payment Method */}
            <div className="bg-white border border-[#EAE6D8] rounded-2xl p-6 shadow-2xs">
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
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#606B45] text-white">
                                {badge}
                              </span>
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
                <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{submitError}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#EAE6D8] rounded-2xl p-6 shadow-sm sticky top-28">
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
                      <div className="inline-flex items-center gap-1 mt-1 bg-[#F7F5EC] border border-[#EAE6D8] rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity === 1
                              ? removeFromCart(item.cartKey || item.id)
                              : decreaseQuantity(item.cartKey || item.id)
                          }
                          className="w-5 h-5 bg-white rounded flex items-center justify-center text-[#292D22] hover:bg-[#606B45] hover:text-white"
                        >
                          {item.quantity === 1 ? (
                            <Trash2 className="w-2.5 h-2.5 text-red-500" />
                          ) : (
                            <Minus className="w-2.5 h-2.5" />
                          )}
                        </button>
                        <span className="w-5 text-center text-[11px] font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => increaseQuantity(item.cartKey || item.id)}
                          className="w-5 h-5 bg-white rounded flex items-center justify-center text-[#292D22] hover:bg-[#606B45] hover:text-white"
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>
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
                      shipping === 0
                        ? "text-[#606B45] font-medium"
                        : "text-[#292D22] font-medium"
                    }
                  >
                    {shipping === 0 ? "FREE" : `$${shipping.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between text-[#77796D]">
                  <span>Tax (8%)</span>
                  <span className="font-medium text-[#292D22]">
                    ${tax.toFixed(2)}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#606B45] font-medium">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> VIP Order Discount
                    </span>
                    <span>-${discount.toFixed(2)}</span>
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="mp-btn-primary w-full py-4 text-sm mt-6 flex items-center justify-center gap-2 shadow-sm disabled:bg-[#858E69]"
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Confirming Order...
                  </span>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Complete Order • ${finalTotal.toFixed(2)}</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-[#77796D] mt-3 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#606B45]" />
                Encrypted demo checkout — No real charge occurs
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
