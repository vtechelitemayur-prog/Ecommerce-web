"use client";

import { useState, useEffect } from "react";
import { Tag, X, Copy, Check, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

function discountLabel(coupon) {
  switch (coupon.discountType) {
    case "percentage":
    case "first_order":
      return `${coupon.discountValue}% OFF`;
    case "fixed":
      return `$${coupon.discountValue} OFF`;
    case "free_shipping":
      return "FREE SHIPPING";
    default:
      return "";
  }
}

function formatExpiry(date) {
  if (!date) return null;
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AvailableCouponCard({ coupon, onApply }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: just apply
    }
  };

  return (
    <div className="border border-dashed border-[#606B45]/50 rounded-xl p-3.5 bg-[#F7F5EC]/60 hover:border-[#606B45] transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono font-bold text-sm text-[#414B30] bg-[#EAE6D8] px-2 py-0.5 rounded-md tracking-wider">
              {coupon.code}
            </span>
            <span className="text-[10px] font-semibold text-[#606B45] bg-[#606B45]/10 px-2 py-0.5 rounded-full uppercase tracking-wide">
              {discountLabel(coupon)}
            </span>
          </div>
          {coupon.description && (
            <p className="text-[11px] text-[#77796D] mt-1.5 leading-relaxed line-clamp-2">
              {coupon.description}
            </p>
          )}
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5 text-[10px] text-[#77796D]">
            {coupon.minOrderAmount > 0 && (
              <span>Min. order ${coupon.minOrderAmount}</span>
            )}
            {coupon.maxDiscount && (
              <span>Max. discount ${coupon.maxDiscount}</span>
            )}
            {coupon.expiryDate && (
              <span>Expires {formatExpiry(coupon.expiryDate)}</span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 text-[10px] font-medium text-[#77796D] hover:text-[#292D22] transition-colors px-2 py-1 rounded-lg border border-[#EAE6D8] bg-white"
          >
            {copied ? <Check className="w-3 h-3 text-[#606B45]" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => onApply(coupon.code)}
            className="text-[10px] font-semibold text-white bg-[#606B45] hover:bg-[#414B30] px-2 py-1 rounded-lg transition-colors"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CouponSection({ shippingFee = 0, compact = false }) {
  const {
    appliedCoupon,
    couponResult,
    couponError,
    isApplyingCoupon,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const [inputCode, setInputCode] = useState("");
  const [publicCoupons, setPublicCoupons] = useState([]);
  const [showOffers, setShowOffers] = useState(false);
  const [loadingOffers, setLoadingOffers] = useState(false);

  useEffect(() => {
    if (!showOffers || publicCoupons.length > 0) return;
    setLoadingOffers(true);
    fetch("/api/coupons/public")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setPublicCoupons(d.coupons || []);
      })
      .catch(() => {})
      .finally(() => setLoadingOffers(false));
  }, [showOffers, publicCoupons.length]);

  const handleApply = () => {
    const code = inputCode.trim() || "";
    applyCoupon(code, shippingFee);
  };

  const handleApplyFromCard = (code) => {
    setInputCode(code);
    applyCoupon(code, shippingFee);
    setShowOffers(false);
  };

  const handleRemove = () => {
    removeCoupon();
    setInputCode("");
  };

  return (
    <div className="space-y-3">
      {/* Applied coupon indicator */}
      {appliedCoupon ? (
        <div className="flex items-center justify-between bg-[#606B45]/10 border border-[#606B45]/30 rounded-xl px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Tag className="w-3.5 h-3.5 text-[#606B45] shrink-0" />
            <div className="min-w-0">
              <span className="font-mono font-bold text-sm text-[#414B30]">
                {appliedCoupon.code}
              </span>
              {couponResult && (
                <p className="text-[11px] text-[#606B45] font-medium">
                  {couponResult.discountAmount > 0 &&
                    `-$${couponResult.discountAmount.toFixed(2)} off`}
                  {couponResult.shippingDiscount > 0 &&
                    ` + free shipping`}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            className="text-[#77796D] hover:text-red-600 transition-colors p-1 rounded-lg hover:bg-red-50 shrink-0"
            aria-label="Remove coupon"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <>
          {/* Coupon input */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#77796D]" />
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleApply())}
                placeholder="Enter coupon code"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-[#EAE6D8] rounded-xl bg-white text-[#292D22] placeholder:text-[#77796D]/60 focus:outline-none focus:ring-2 focus:ring-[#606B45]/30 focus:border-[#606B45] transition-all font-mono tracking-wider uppercase"
                disabled={isApplyingCoupon}
              />
            </div>
            <button
              type="button"
              onClick={handleApply}
              disabled={isApplyingCoupon || !inputCode.trim()}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#606B45] hover:bg-[#414B30] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors shrink-0 flex items-center gap-1.5"
            >
              {isApplyingCoupon ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                "Apply"
              )}
            </button>
          </div>

          {/* Error message */}
          {couponError && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 px-1">
              <X className="w-3 h-3 shrink-0" />
              {couponError}
            </p>
          )}
        </>
      )}

      {/* Available offers toggle — hidden in compact mode */}
      {!compact && !appliedCoupon && (
        <div>
          <button
            type="button"
            onClick={() => setShowOffers((v) => !v)}
            className="flex items-center gap-1.5 text-xs font-medium text-[#606B45] hover:text-[#414B30] transition-colors"
          >
            <Tag className="w-3.5 h-3.5" />
            View available offers
            {showOffers ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showOffers && (
            <div className="mt-2.5 space-y-2">
              {loadingOffers ? (
                <div className="flex items-center gap-2 text-xs text-[#77796D] py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading offers...
                </div>
              ) : publicCoupons.length === 0 ? (
                <p className="text-xs text-[#77796D] py-1">
                  No public offers available right now.
                </p>
              ) : (
                publicCoupons.map((c) => (
                  <AvailableCouponCard
                    key={c.id}
                    coupon={c}
                    onApply={handleApplyFromCard}
                  />
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
