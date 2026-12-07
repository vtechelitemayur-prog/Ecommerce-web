"use client";

/**
 * Shared public coupon fetcher with module-level cache.
 * All components share one fetch per 5-minute window — no per-card requests.
 */

import { useState, useEffect } from "react";

let _cache = null; // { coupons: [], fetchedAt: number }
const TTL_MS = 5 * 60 * 1000;

async function fetchPublicCoupons() {
  if (_cache && Date.now() - _cache.fetchedAt < TTL_MS) {
    return _cache.coupons;
  }
  try {
    const res = await fetch("/api/coupons/public", { cache: "no-store" });
    if (!res.ok) return _cache?.coupons || [];
    const data = await res.json();
    const coupons = data.success ? (data.coupons || []) : [];
    _cache = { coupons, fetchedAt: Date.now() };
    return coupons;
  } catch {
    return _cache?.coupons || [];
  }
}

/**
 * Returns coupons eligible for a given product.
 * Mirrors backend calculateEligibleSubtotal logic:
 *   - Both arrays empty → sitewide (eligible for all products)
 *   - applicableProducts non-empty → productId must be in the list
 *   - applicableCategories non-empty → category must match (case-insensitive)
 *   - If both are set, either match qualifies
 */
export function getCouponsForProduct(coupons, productId, category) {
  if (!Array.isArray(coupons) || coupons.length === 0) return [];
  const pid = String(productId || "");
  const cat = (category || "").toLowerCase();

  return coupons.filter((c) => {
    const hasProductRestriction =
      Array.isArray(c.applicableProducts) && c.applicableProducts.length > 0;
    const hasCategoryRestriction =
      Array.isArray(c.applicableCategories) && c.applicableCategories.length > 0;

    if (!hasProductRestriction && !hasCategoryRestriction) return true;

    const matchesProduct =
      hasProductRestriction &&
      pid &&
      c.applicableProducts.some((id) => String(id) === pid);
    const matchesCategory =
      hasCategoryRestriction &&
      cat &&
      c.applicableCategories.some((c2) => c2.toLowerCase() === cat);

    return matchesProduct || matchesCategory;
  });
}

export function discountLabel(coupon) {
  switch (coupon.discountType) {
    case "percentage":
    case "first_order":
      return `Extra ${coupon.discountValue}% OFF`;
    case "fixed":
      return `Extra $${coupon.discountValue} OFF`;
    case "free_shipping":
      return "Free Shipping";
    default:
      return "";
  }
}

export function usePublicCoupons() {
  const [coupons, setCoupons] = useState(_cache?.coupons || []);
  const [loading, setLoading] = useState(!_cache);

  useEffect(() => {
    let cancelled = false;
    fetchPublicCoupons().then((result) => {
      if (!cancelled) {
        setCoupons(result);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { coupons, loading };
}
