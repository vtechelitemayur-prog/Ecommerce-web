"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [appliedCoupon, setAppliedCoupon] = useState(null); // { code, description, discountType, discountValue }
  const [couponResult, setCouponResult] = useState(null);   // { discountAmount, shippingDiscount, eligibleSubtotal }
  const [couponError, setCouponError] = useState("");
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const prevCartSignatureRef = useRef("");

  const openCheckout = useCallback(() => {
    setIsWishlistOpen(false);
    setIsCheckoutOpen(true);
  }, []);

  const closeCheckout = useCallback(() => setIsCheckoutOpen(false), []);

  const openWishlist = useCallback(() => {
    setIsCheckoutOpen(false);
    setIsWishlistOpen(true);
  }, []);

  const closeWishlist = useCallback(() => setIsWishlistOpen(false), []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []); 

  const showToast = useCallback(
    (message, variant = "success", title = null) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant, title }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3200);
    },
    [dismissToast]
  );

  // Load cart and wishlist from localStorage on mount
  useEffect(() => {
    try {
      const storedCart = localStorage.getItem("oliveco_cart");
      if (storedCart) {
        setCartItems(JSON.parse(storedCart));
      }
      const storedWishlist = localStorage.getItem("oliveco_wishlist");
      if (storedWishlist) {
        setWishlistIds(JSON.parse(storedWishlist));
      }
    } catch (e) {
      console.error("Failed to load stored state:", e);
    }
    setIsLoaded(true);
  }, []);

  // Persist cart to localStorage whenever it changes
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem("oliveco_cart", JSON.stringify(cartItems));
    }
  }, [cartItems, isLoaded]);

  // Persist wishlist to localStorage whenever it changes
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem("oliveco_wishlist", JSON.stringify(wishlistIds));
    }
  }, [wishlistIds, isLoaded]);

  const addToCart = (product, quantity = 1, selectedSize = null, selectedColor = null) => {
    setCartItems((prev) => {
      const key = `${product.id}-${selectedSize}-${selectedColor}`;
      const existing = prev.find(
        (item) =>
          item.id === product.id &&
          item.selectedSize === selectedSize &&
          item.selectedColor === selectedColor
      );
      if (existing) {
        return prev.map((item) =>
          item.id === product.id &&
          item.selectedSize === selectedSize &&
          item.selectedColor === selectedColor
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        { ...product, quantity, selectedSize, selectedColor, cartKey: key },
      ];
    });
    showToast(`${product.name} added to your bag`, "cart", "Added to Bag");
  };

  const increaseQuantity = (idOrKey) => {
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.cartKey === idOrKey || String(item.id) === String(idOrKey)) {
          return { ...item, quantity: item.quantity + 1 };
        }
        return item;
      })
    );
  };

  const decreaseQuantity = (idOrKey) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.cartKey === idOrKey || String(item.id) === String(idOrKey)) {
            const newQty = item.quantity - 1;
            return newQty >= 1 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (idOrKey) => {
    setCartItems((prev) =>
      prev.filter(
        (item) => item.cartKey !== idOrKey && String(item.id) !== String(idOrKey)
      )
    );
    showToast("Item removed from bag", "info");
  };

  const updateQuantity = (idOrKey, quantity) => {
    if (quantity < 1) {
      removeFromCart(idOrKey);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) =>
        item.cartKey === idOrKey || String(item.id) === String(idOrKey)
          ? { ...item, quantity }
          : item
      )
    );
  };

  const clearCart = useCallback(() => {
    setCartItems((currentItems) =>
      currentItems.length === 0 ? currentItems : [],
    );
    setAppliedCoupon(null);
    setCouponResult(null);
    setCouponError("");
  }, []);

  // Replace the whole cart from the server (used to hydrate the persisted cart
  // for a signed-in customer after login or a refresh).
  const replaceCart = useCallback((items) => {
    setCartItems(Array.isArray(items) ? items : []);
  }, []);

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    setCouponResult(null);
    setCouponError("");
    showToast("Coupon removed", "info");
  }, [showToast]);

  const applyCoupon = useCallback(
    async (code, shippingFee = 0) => {
      const trimmed = (code || "").trim().toUpperCase();
      if (!trimmed) {
        setCouponError("Please enter a coupon code");
        return;
      }
      if (isApplyingCoupon) return;
      setIsApplyingCoupon(true);
      setCouponError("");

      try {
        const res = await fetch("/api/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            code: trimmed,
            shippingFee,
            items: cartItems.map((item) => ({
              productId: item._id || item.id,
              quantity: item.quantity,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setCouponError(data.error || "Invalid coupon code");
          setAppliedCoupon(null);
          setCouponResult(null);
          return;
        }
        setAppliedCoupon(data.coupon);
        setCouponResult({
          discountAmount: data.discountAmount,
          shippingDiscount: data.shippingDiscount,
          eligibleSubtotal: data.eligibleSubtotal,
        });
        setCouponError("");
        showToast(`Coupon "${data.coupon.code}" applied!`, "success", "Coupon Applied");
      } catch {
        setCouponError("Failed to validate coupon. Please try again.");
      } finally {
        setIsApplyingCoupon(false);
      }
    },
    [cartItems, isApplyingCoupon, showToast]
  );

  const refreshCoupon = useCallback(
    async (shippingFee = 0) => {
      if (!appliedCoupon) return;
      try {
        const res = await fetch("/api/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            code: appliedCoupon.code,
            shippingFee,
            items: cartItems.map((item) => ({
              productId: item._id || item.id,
              quantity: item.quantity,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setCouponError(data.error || "Coupon is no longer valid");
          setAppliedCoupon(null);
          setCouponResult(null);
          showToast(data.error || "Coupon is no longer valid", "error", "Coupon Removed");
          return;
        }
        setCouponResult({
          discountAmount: data.discountAmount,
          shippingDiscount: data.shippingDiscount,
          eligibleSubtotal: data.eligibleSubtotal,
        });
        setCouponError("");
      } catch {
        // silent — don't disrupt UX on network errors during refresh
      }
    },
    [appliedCoupon, cartItems, showToast]
  );

  // Auto-revalidate coupon when cart items change (quantity or items added/removed)
  useEffect(() => {
    if (!isLoaded || !appliedCoupon) return;
    const signature = cartItems
      .map((i) => `${i._id || i.id}:${i.quantity}`)
      .sort()
      .join(",");
    if (prevCartSignatureRef.current === "") {
      prevCartSignatureRef.current = signature;
      return;
    }
    if (prevCartSignatureRef.current !== signature) {
      prevCartSignatureRef.current = signature;
      refreshCoupon();
    }
  }, [cartItems, appliedCoupon, isLoaded, refreshCoupon]);

  const toggleWishlist = (productOrId) => {
    const id = typeof productOrId === "object" ? productOrId.id : productOrId;
    const name = typeof productOrId === "object" ? productOrId.name : "Item";
    setWishlistIds((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        showToast(`${name} removed from wishlist`, "info");
        return prev.filter((wId) => wId !== id);
      } else {
        showToast(`${name} saved to wishlist`, "wishlist", "Wishlist Updated");
        return [...prev, id];
      }
    });
  };

  const isWishlisted = (productId) => wishlistIds.includes(productId);

  // Return 0 until localStorage is loaded to avoid hydration mismatch
  const cartCount = isLoaded
    ? cartItems.reduce((sum, item) => sum + item.quantity, 0)
    : 0;
  const cartTotal = cartItems.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const couponDiscount = couponResult?.discountAmount || 0;
  const couponShippingDiscount = couponResult?.shippingDiscount || 0;
  const wishlistCount = isLoaded ? wishlistIds.length : 0;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        removeFromCart,
        updateQuantity,
        increaseQuantity,
        decreaseQuantity,
        clearCart,
        replaceCart,
        cartCount,
        cartTotal,
        couponDiscount,
        couponShippingDiscount,
        appliedCoupon,
        couponResult,
        couponError,
        isApplyingCoupon,
        applyCoupon,
        removeCoupon,
        refreshCoupon,
        isLoaded,
        isCheckoutOpen,
        openCheckout,
        closeCheckout,
        wishlistIds,
        wishlistCount,
        toggleWishlist,
        isWishlisted,
        isWishlistOpen,
        openWishlist,
        closeWishlist,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
