"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  X,
  Trash2,
  MapPin,
  CreditCard,
  Smartphone,
  Banknote,
  Check,
  Lock,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { Badge, Button, FormField, Input } from "@/components/ui";
import { EmptyState } from "@/components/feedback";
import { QuantityStepper } from "@/components/forms";
import { getAvailableProductStock } from "@/utils/product-inventory";

export default function CheckoutDrawer({ isOpen: propIsOpen, onClose: propOnClose }) {
  const router = useRouter();
  const {
    cartItems,
    cartTotal,
    clearCart,
    isCheckoutOpen,
    closeCheckout,
    increaseQuantity,
    decreaseQuantity,
    removeFromCart,
    showToast,
  } = useCart();

  // Support both context state and explicit props
  const isOpen = propIsOpen !== undefined ? propIsOpen : isCheckoutOpen;
  const onClose = propOnClose !== undefined ? propOnClose : closeCheckout;

  const [address, setAddress] = useState({
    fullName: "",
    phone: "",
    streetAddress: "",
    city: "",
    postalCode: "",
  });

  const [errors, setErrors] = useState({});
  const [paymentMethod, setPaymentMethod] = useState("cod"); // "cod" | "upi" | "card"
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placedOrderDetails, setPlacedOrderDetails] = useState(null);

  // Calculations
  const deliveryFee = cartTotal >= 150 || cartTotal === 0 ? 0 : 12.99;
  const discount = cartTotal > 200 ? 25.0 : 0;
  const finalTotal = Math.max(0, cartTotal + deliveryFee - discount);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const validate = () => {
    const newErrors = {};
    if (!address.fullName.trim()) newErrors.fullName = "Full name is required";
    if (!address.phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!/^[0-9+\s-]{8,15}$/.test(address.phone.trim())) {
      newErrors.phone = "Enter a valid phone number";
    }
    if (!address.streetAddress.trim()) {
      newErrors.streetAddress = "Address is required";
    }
    if (!address.city.trim()) newErrors.city = "City is required";
    if (!address.postalCode.trim()) {
      newErrors.postalCode = "Postal code is required";
    }

    if (paymentMethod === "upi" && !upiId.trim()) {
      newErrors.upiId = "UPI ID is required";
    }

    if (paymentMethod === "card") {
      if (!cardNumber.trim()) newErrors.cardNumber = "Card number is required";
      if (!cardExpiry.trim()) newErrors.cardExpiry = "Expiry is required";
      if (!cardCvv.trim()) newErrors.cardCvv = "CVV is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value) => {
    setAddress((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[field];
        return updated;
      });
    }
  };

  const handlePlaceOrder = (e) => {
    e.preventDefault();
    if (onClose) onClose();
    router.push("/checkout");
  };

  const handleClose = () => {
    if (onClose) onClose();
    if (orderPlaced) {
      setTimeout(() => {
        setOrderPlaced(false);
        setPlacedOrderDetails(null);
      }, 400);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[9999] transition-all duration-300 ${
        isOpen ? "pointer-events-auto visible" : "pointer-events-none invisible"
      }`}
    >
      {/* Overlay */}
      <div
        onClick={handleClose}
        aria-hidden="true"
        className={`absolute inset-0 bg-[#292D22]/60 backdrop-blur-sm transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag and Express Checkout"
        className={`absolute top-0 right-0 bottom-0 h-full w-full sm:w-[480px] max-w-full bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-out transform ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE6D8] bg-[#F7F5EC] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-[#292D22] font-heading">
                Bag & Express Checkout
              </h2>
              <Badge
                variant="subtle"
                size="xs"
                className="bg-white uppercase tracking-wider text-[#606B45]"
                icon={<Lock className="w-2.5 h-2.5 text-[#606B45]" />}
              >
                Secure
              </Badge>
            </div>
            <p className="text-xs text-[#77796D] mt-0.5">
              Review items or complete your order below
            </p>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={handleClose}
            aria-label="Close drawer"
            className="rounded-full"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Content */}
        {orderPlaced && placedOrderDetails ? (
          /* Order Confirmation Screen */
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-[#606B45] rounded-full flex items-center justify-center mb-4 shadow-md text-white">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#606B45] bg-[#F7F5EC] border border-[#EAE6D8] px-3 py-1 rounded-full mb-2">
              Order Confirmed
            </span>
            <h3 className="text-2xl font-semibold text-[#292D22] mb-1 font-heading">
              Thank You!
            </h3>
            <p className="text-xs text-[#77796D] max-w-xs mb-5">
              Your order{" "}
              <span className="font-semibold text-[#292D22]">
                #{placedOrderDetails.orderId}
              </span>{" "}
              is confirmed and being prepared.
            </p>

            <div className="w-full bg-[#F7F5EC]/70 rounded-2xl border border-[#EAE6D8] p-4 text-left text-xs mb-6 space-y-2">
              <div className="flex justify-between pb-2 border-b border-[#EAE6D8]">
                <span className="text-[#77796D]">Date</span>
                <span className="font-medium text-[#292D22]">{placedOrderDetails.date}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-[#EAE6D8]">
                <span className="text-[#77796D]">Payment</span>
                <span className="font-medium text-[#292D22]">{placedOrderDetails.paymentMethod}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-[#EAE6D8]">
                <span className="text-[#77796D]">Delivery to</span>
                <span className="font-medium text-[#292D22] text-right truncate max-w-[180px]">
                  {placedOrderDetails.address.fullName}, {placedOrderDetails.address.city}
                </span>
              </div>
              <div className="flex justify-between pt-1 font-semibold text-sm">
                <span>Total Paid</span>
                <span className="text-[#606B45]">${placedOrderDetails.total.toFixed(2)}</span>
              </div>
            </div>

            <Button fullWidth size="lg" onClick={handleClose}>
              Continue Shopping
            </Button>
          </div>
        ) : cartItems.length === 0 ? (
          /* Empty Bag */
          <div className="flex-1 overflow-y-auto p-6 flex items-center justify-center">
            <EmptyState
              bordered={false}
              icon={<ShoppingBag className="w-7 h-7 text-[#606B45]" />}
              title="Your Bag is Empty"
              description="Looks like you haven't added any items yet. Explore our sustainable collection to get started."
              action={
                <Button
                  href="/products"
                  size="md"
                  onClick={handleClose}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                >
                  Shop Collection
                </Button>
              }
            />
          </div>
        ) : (
          /* Non-Empty Bag: Items + Express Delivery Form */
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {/* Bag Items List */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-[#292D22] uppercase tracking-wider">
                  Items ({cartItems.reduce((acc, item) => acc + item.quantity, 0)})
                </span>
                <span className="text-xs text-[#606B45] font-medium">
                  ${cartTotal.toFixed(2)} Subtotal
                </span>
              </div>

              <div className="space-y-3">
                {cartItems.map((item) => {
                  const itemKey = item.cartKey || item.id;
                  return (
                    <div
                      key={itemKey}
                      className="flex gap-3 p-3 rounded-2xl bg-[#F7F5EC]/60 border border-[#EAE6D8]"
                    >
                      <div className="relative w-16 h-20 rounded-xl overflow-hidden bg-white shrink-0 border border-[#EAE6D8]">
                        <Image
                          src={item.image || item.images?.[0] || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80"}
                          alt={item.name || "Product"}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-1">
                          <div className="min-w-0">
                            <h4 className="text-xs font-semibold text-[#292D22] truncate">
                              {item.name || "Item"}
                            </h4>
                            <p className="text-[10px] text-[#77796D] mt-0.5">
                              {item.selectedSize && `Size: ${item.selectedSize}`}
                              {item.selectedSize && item.selectedColor && " · "}
                              {item.selectedColor && `Color: ${item.selectedColor}`}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(itemKey)}
                            aria-label="Remove item"
                            className="text-[#77796D] hover:text-red-500 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <QuantityStepper
                            size="xs"
                            value={item.quantity}
                            onDecrease={() => decreaseQuantity(itemKey)}
                            onIncrease={() => increaseQuantity(itemKey)}
                            max={getAvailableProductStock(
                              item,
                              item.selectedSize,
                              item.selectedColor,
                            )}
                          />
                          <span className="text-xs font-semibold text-[#292D22]">
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Express Checkout Form */}
            <form onSubmit={handlePlaceOrder} className="space-y-5 pt-4 border-t border-[#EAE6D8]">
              <div>
                <h3 className="text-xs font-semibold text-[#292D22] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#606B45]" /> Delivery Address
                </h3>
                <div className="space-y-2.5">
                  <FormField error={errors.fullName}>
                    <Input
                      type="text"
                      size="sm"
                      placeholder="Full Name *"
                      value={address.fullName}
                      onChange={(e) => handleInputChange("fullName", e.target.value)}
                      error={Boolean(errors.fullName)}
                    />
                  </FormField>

                  <FormField error={errors.phone}>
                    <Input
                      type="tel"
                      size="sm"
                      placeholder="Phone Number (e.g. +91 98765 43210) *"
                      value={address.phone}
                      onChange={(e) => handleInputChange("phone", e.target.value)}
                      error={Boolean(errors.phone)}
                    />
                  </FormField>

                  <FormField error={errors.streetAddress}>
                    <Input
                      type="text"
                      size="sm"
                      placeholder="Street Address, Apartment, Suite *"
                      value={address.streetAddress}
                      onChange={(e) => handleInputChange("streetAddress", e.target.value)}
                      error={Boolean(errors.streetAddress)}
                    />
                  </FormField>

                  <div className="grid grid-cols-2 gap-2">
                    <FormField error={errors.city}>
                      <Input
                        type="text"
                        size="sm"
                        placeholder="City *"
                        value={address.city}
                        onChange={(e) => handleInputChange("city", e.target.value)}
                        error={Boolean(errors.city)}
                      />
                    </FormField>
                    <FormField error={errors.postalCode}>
                      <Input
                        type="text"
                        size="sm"
                        placeholder="Postal Code *"
                        value={address.postalCode}
                        onChange={(e) => handleInputChange("postalCode", e.target.value)}
                        error={Boolean(errors.postalCode)}
                      />
                    </FormField>
                  </div>
                </div>
              </div>

              {/* Payment Methods */}
              <div>
                <h3 className="text-xs font-semibold text-[#292D22] uppercase tracking-wider mb-2.5">
                  Payment Option
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("cod")}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      paymentMethod === "cod"
                        ? "border-[#606B45] bg-[#F7F5EC] text-[#292D22] font-semibold"
                        : "border-[#EAE6D8] bg-white text-[#77796D] hover:border-[#858E69]"
                    }`}
                  >
                    <Banknote className="w-4 h-4 mx-auto mb-1 text-[#606B45]" />
                    <span className="text-[11px] block">Cash / COD</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("upi")}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      paymentMethod === "upi"
                        ? "border-[#606B45] bg-[#F7F5EC] text-[#292D22] font-semibold"
                        : "border-[#EAE6D8] bg-white text-[#77796D] hover:border-[#858E69]"
                    }`}
                  >
                    <Smartphone className="w-4 h-4 mx-auto mb-1 text-[#606B45]" />
                    <span className="text-[11px] block">UPI / QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("card")}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      paymentMethod === "card"
                        ? "border-[#606B45] bg-[#F7F5EC] text-[#292D22] font-semibold"
                        : "border-[#EAE6D8] bg-white text-[#77796D] hover:border-[#858E69]"
                    }`}
                  >
                    <CreditCard className="w-4 h-4 mx-auto mb-1 text-[#606B45]" />
                    <span className="text-[11px] block">Card</span>
                  </button>
                </div>

                {paymentMethod === "upi" && (
                  <FormField className="mt-3" error={errors.upiId}>
                    <Input
                      type="text"
                      size="sm"
                      placeholder="Enter UPI ID (e.g. name@okhdfcbank)"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      error={Boolean(errors.upiId)}
                    />
                  </FormField>
                )}

                {paymentMethod === "card" && (
                  <div className="mt-3 space-y-2">
                    <Input
                      type="text"
                      size="sm"
                      placeholder="Card Number (16 digits)"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        type="text"
                        size="sm"
                        placeholder="MM/YY"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                      />
                      <Input
                        type="password"
                        size="sm"
                        placeholder="CVV"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Order Calculation Summary */}
              <div className="p-4 rounded-2xl bg-[#F7F5EC] border border-[#EAE6D8] space-y-2 text-xs">
                <div className="flex justify-between text-[#77796D]">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#292D22]">${cartTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#77796D]">
                  <span>Estimated Delivery</span>
                  <span>{deliveryFee === 0 ? "FREE" : `$${deliveryFee.toFixed(2)}`}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#606B45]">
                    <span>VIP Tier Discount</span>
                    <span>-${discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#EAE6D8] font-bold text-sm text-[#292D22]">
                  <span>Total Amount</span>
                  <span className="text-[#606B45]">${finalTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={isSubmitting}
              >
                {isSubmitting
                  ? "Confirming Order..."
                  : `Place Order · $${finalTotal.toFixed(2)}`}
              </Button>
            </form>
          </div>
        )}

        {/* Drawer Footer Guarantees */}
        <div className="px-6 py-3 border-t border-[#EAE6D8] bg-[#F7F5EC]/70 flex items-center justify-between text-[11px] text-[#77796D] shrink-0">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#606B45]" /> 256-bit SSL Encrypted
          </span>
          <span>Free returns within 30 days</span>
        </div>
      </aside>
    </div>
  );
}
