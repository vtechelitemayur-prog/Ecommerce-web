"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

// Tracks which account the locally cached cart belongs to, so a guest cart can
// be merged exactly once on sign-in without leaking between accounts.
const CART_OWNER_KEY = "oliveco_cart_owner";
const MAX_ITEM_QUANTITY = 99;

function toPayload(items) {
  return (items || []).map((item) => ({
    productId: item._id || item.id,
    size: item.selectedSize ?? null,
    color: item.selectedColor ?? null,
    quantity: item.quantity,
  }));
}

function mergeCartPayloads(base, extra) {
  const keyOf = (item) =>
    `${String(item.productId)}|${item.size || ""}|${item.color || ""}`;
  const map = new Map();

  for (const item of [...base, ...extra]) {
    const key = keyOf(item);
    if (map.has(key)) {
      const existing = map.get(key);
      existing.quantity = Math.min(
        MAX_ITEM_QUANTITY,
        existing.quantity + (Number(item.quantity) || 1),
      );
    } else {
      map.set(key, {
        ...item,
        quantity: Math.min(
          MAX_ITEM_QUANTITY,
          Math.max(1, Number(item.quantity) || 1),
        ),
      });
    }
  }

  return [...map.values()];
}

/**
 * Bridges the localStorage cart with the server-persisted cart for signed-in
 * customers. Guests keep using localStorage only. Renders nothing.
 */
export default function CartServerSync() {
  const { user, isLoading, authFetch } = useAuth();
  const { cartItems, isLoaded, replaceCart } = useCart();

  const hydratedForRef = useRef(null);
  const lastSyncedRef = useRef(null);
  const pushTimerRef = useRef(null);
  const itemsRef = useRef(cartItems);
  itemsRef.current = cartItems;

  // Hydrate (and one-time merge a guest cart) whenever the account changes.
  useEffect(() => {
    if (isLoading || !isLoaded) return undefined;

    if (!user) {
      if (hydratedForRef.current) {
        hydratedForRef.current = null;
        lastSyncedRef.current = null;
        try {
          window.localStorage.removeItem(CART_OWNER_KEY);
        } catch {
          // ignore storage failures
        }
        replaceCart([]);
      }
      return undefined;
    }

    if (hydratedForRef.current === user.id) return undefined;
    hydratedForRef.current = user.id;

    let cancelled = false;
    (async () => {
      try {
        const response = await authFetch("/api/cart");
        const data = await response.json(); 
        const serverItems =
          response.ok && data.success ? data.items || [] : [];

        let owner = null;
        try {
          owner = window.localStorage.getItem(CART_OWNER_KEY);
        } catch {
          // ignore storage failures
        }
        const hasLocalItems =
          Array.isArray(itemsRef.current) && itemsRef.current.length > 0;
        const isGuestCart = hasLocalItems && owner !== user.id;

        let canonical = serverItems;
        if (isGuestCart) {
          const merged = mergeCartPayloads(
            toPayload(serverItems),
            toPayload(itemsRef.current),
          );
          const saveResponse = await authFetch("/api/cart", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: merged }),
          });
          const saveData = await saveResponse.json();
          if (saveResponse.ok && saveData.success) {
            canonical = saveData.items || [];
          }
        }

        if (cancelled) return;
        lastSyncedRef.current = JSON.stringify(canonical);
        replaceCart(canonical);
        try {
          window.localStorage.setItem(CART_OWNER_KEY, user.id);
        } catch {
          // ignore storage failures
        }
      } catch {
        // Network failure: keep the local cart untouched.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, isLoading, isLoaded, authFetch, replaceCart]);

  // Push local mutations to the server once the cart has been hydrated.
  useEffect(() => {
    if (isLoading || !isLoaded || !user) return undefined;
    if (hydratedForRef.current !== user.id) return undefined;

    const serialized = JSON.stringify(cartItems);
    if (serialized === lastSyncedRef.current) return undefined;

    clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(async () => {
      try {
        const response = await authFetch("/api/cart", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: toPayload(itemsRef.current) }),
        });
        const data = await response.json();
        if (response.ok && data.success) {
          lastSyncedRef.current = JSON.stringify(itemsRef.current);
        }
      } catch {
        // Network failure: retry on the next change.
      }
    }, 500);

    return () => clearTimeout(pushTimerRef.current);
  }, [cartItems, user, isLoading, isLoaded, authFetch]);

  return null;
}
