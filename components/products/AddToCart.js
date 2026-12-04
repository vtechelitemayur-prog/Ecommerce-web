"use client";

import { useState } from "react";
import { ShoppingBag, Check } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { Button } from "@/components/ui";
import { getAvailableProductStock } from "@/utils/product-inventory";

export default function AddToCart({
  product,
  selectedSize,
  selectedColor,
  quantity = 1,
}) {
  const { addToCart } = useCart();
  const [added, setAdded] = useState(false);
  const availableStock = getAvailableProductStock(
    product,
    selectedSize,
    selectedColor,
  );
  const isOutOfStock = availableStock <= 0;
  const exceedsAvailableStock = quantity > availableStock;

  const handleAdd = () => {
    if (isOutOfStock || exceedsAvailableStock) return;
    addToCart(product, quantity, selectedSize, selectedColor);
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <Button
      variant={added ? "secondary" : "primary"}
      size="lg"
      fullWidth
      onClick={handleAdd}
      disabled={isOutOfStock || exceedsAvailableStock}
      leftIcon={
        isOutOfStock ? null : added ? (
          <Check className="w-4 h-4" />
        ) : (
          <ShoppingBag className="w-4 h-4" />
        )
      }
      className={isOutOfStock ? "bg-[#EAE6D8] text-[#77796D]" : undefined}
    >
      {isOutOfStock
        ? "Out of Stock"
        : exceedsAvailableStock
          ? "Insufficient Stock"
          : added
            ? "Added to Bag"
            : "Add to Bag"}
    </Button>
  );
}
