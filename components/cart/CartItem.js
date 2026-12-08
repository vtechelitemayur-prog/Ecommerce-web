"use client";

import Image from "next/image";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { Badge, Button, Card } from "@/components/ui";
import { QuantityStepper } from "@/components/forms";
import { getAvailableProductStock } from "@/utils/product-inventory";

export default function CartItem({ item }) {
  const { increaseQuantity, decreaseQuantity, removeFromCart } = useCart();
  const itemIdentifier = item.cartKey || item.id;

  const handleDecrease = () => {
    if (item.quantity > 1 && decreaseQuantity) {
      decreaseQuantity(itemIdentifier);
    }
  };

  const handleIncrease = () => {
    if (increaseQuantity) {
      increaseQuantity(itemIdentifier);
    }
  };

  const handleRemove = () => {
    if (removeFromCart) {
      removeFromCart(itemIdentifier);
    }
  };

  const itemUrl = `/products/${item.slug || item.id || item._id}`;
  const itemImage = item.image || item.images?.[0] || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";

  return (
    <Card variant="interactive" padding="sm" className="flex gap-4 sm:p-5">
      {/* Product Image */}
      <Link
        href={itemUrl}
        className="relative w-20 sm:w-24 aspect-[4/5] rounded-xl overflow-hidden shrink-0 bg-[#EAE6D8] border border-[#EAE6D8]"
        aria-label={`View ${item.name || "Product"}`}
      >
        <Image
          src={itemImage}
          alt={item.name || "Product"}
          fill
          className="object-cover hover:scale-105 transition-transform duration-300"
          unoptimized
        />
      </Link>

      {/* Product Details & Controls */}
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-[#858E69] font-semibold uppercase tracking-wider mb-0.5">
                {item.category}
              </p>
              <Link href={itemUrl}>
                <h3 className="text-[#292D22] font-medium text-sm sm:text-base leading-snug hover:text-[#606B45] transition-colors line-clamp-1">
                  {item.name || "Product"}
                </h3>
              </Link>
            </div>

            {/* Remove button */}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleRemove}
              aria-label={`Remove ${item.name}`}
              className="hover:text-red-500 hover:bg-red-50 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>

          <div className="flex flex-wrap gap-2 mt-2 text-[11px] text-[#77796D]">
            {item.selectedSize && (
              <Badge variant="subtle" size="xs" className="font-normal">
                Size: <strong className="text-[#292D22] font-medium">{item.selectedSize}</strong>
              </Badge>
            )}
            {item.selectedColor && (
              <Badge variant="subtle" size="xs" className="font-normal">
                Color: <strong className="text-[#292D22] font-medium">{item.selectedColor}</strong>
              </Badge>
            )}
          </div>
        </div>

        {/* Quantity Controls & Price */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#F7F5EC]">
          <QuantityStepper
            value={item.quantity}
            onDecrease={handleDecrease}
            onIncrease={handleIncrease}
            max={getAvailableProductStock(
              item,
              item.selectedSize,
              item.selectedColor,
            )}
            size="sm"
          />

          {/* Item Price */}
          <div className="text-right">
            <span className="font-heading text-[#292D22] font-semibold text-base sm:text-lg">
              ${((item.price || 0) * (item.quantity || 1)).toFixed(2)}
            </span>
            {item.quantity > 1 && (
              <p className="text-[11px] text-[#77796D]">
                ${(item.price || 0).toFixed(2)} each
              </p>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
