"use client";

import { useState } from "react";
import { Tag, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { usePublicCoupons, getCouponsForProduct, discountLabel } from "@/hooks/usePublicCoupons";

function formatExpiry(date) {
  if (!date) return null;
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function CouponOfferRow({ coupon }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="flex items-start justify-between gap-3 py-3 border-b border-[#EAE6D8] last:border-0">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className="font-mono font-bold text-xs text-[#414B30] bg-[#EAE6D8] px-2 py-0.5 rounded-md tracking-wider">
            {coupon.code}
          </span>
          <span className="text-[10px] font-semibold text-[#606B45] bg-[#606B45]/10 px-2 py-0.5 rounded-full uppercase tracking-wide">
            {discountLabel(coupon)}
          </span>
        </div>
        {coupon.description && (
          <p className="text-[11px] text-[#77796D] leading-relaxed mb-1">
            {coupon.description}
          </p>
        )}
        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[#77796D]">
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
      <button
        type="button"
        onClick={handleCopy}
        className="flex items-center gap-1 text-[10px] font-semibold shrink-0 px-2.5 py-1.5 rounded-lg border border-[#EAE6D8] bg-white hover:border-[#606B45] hover:text-[#606B45] transition-colors"
      >
        {copied ? (
          <Check className="w-3 h-3 text-[#606B45]" />
        ) : (
          <Copy className="w-3 h-3" />
        )}
        {copied ? "Copied!" : "Copy"}
      </button>
    </div>
  );
}

export default function ProductCouponOffers({ productId, category }) {
  const { coupons, loading } = usePublicCoupons();
  const [expanded, setExpanded] = useState(false);

  const eligible = getCouponsForProduct(coupons, productId, category);

  if (loading || eligible.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[#EAE6D8] bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#F7F5EC]/60 transition-colors"
      >
        <span className="flex items-center gap-2 text-xs font-semibold text-[#292D22]">
          <Tag className="w-3.5 h-3.5 text-[#606B45]" />
          {eligible.length} Offer{eligible.length > 1 ? "s" : ""} Available
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5 text-[#77796D]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[#77796D]" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-1">
          {eligible.map((c) => (
            <CouponOfferRow key={c.id} coupon={c} />
          ))}
        </div>
      )}
    </div>
  );
}
