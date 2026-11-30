"use client";

import { useState } from "react";
import { ShoppingBag, Check } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

export default function AddToCart({
  product,
  selectedSize,
  selectedColor,
  quantity = 1,
}) {
  const { addToCart } = useCart();
  const [added, setAdded] = useState(false);
  const isOutOfStock = product.stock !== undefined && product.stock <= 0;

  const handleAdd = () => {
    if (isOutOfStock) return;
    addToCart(product, quantity, selectedSize, selectedColor);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleAdd}
      disabled={isOutOfStock}
      className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-xl text-sm font-medium tracking-wide transition-all duration-200 shadow-xs active:scale-[0.985] ${
        isOutOfStock
          ? "bg-[#EAE6D8] text-[#77796D] cursor-not-allowed opacity-75"
          : added
          ? "bg-[#414B30] text-white"
          : "bg-[#606B45] hover:bg-[#414B30] text-white hover:shadow-md"
      }`}
    >
      {isOutOfStock ? (
        <span>Out of Stock</span>
      ) : added ? (
        <>
          <Check className="w-4 h-4" />
          <span>Added to Bag</span>
        </>
      ) : (
        <>
          <ShoppingBag className="w-4 h-4" />
          <span>Add to Bag</span>
        </>
      )}
    </button>
  );
}
