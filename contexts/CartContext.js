"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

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
  }, []);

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
        cartCount,
        cartTotal,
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
