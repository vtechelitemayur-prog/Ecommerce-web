"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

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
    <div className="mp-card flex gap-4 p-4 sm:p-5">
      {/* Product Image */}
      <Link
        href={itemUrl}
        className="relative w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden shrink-0 bg-[#EAE6D8] border border-[#EAE6D8]"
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
            <button
              type="button"
              onClick={handleRemove}
              aria-label={`Remove ${item.name}`}
              className="p-2 text-[#77796D] hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2 mt-2 text-[11px] text-[#77796D]">
            {item.selectedSize && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#F7F5EC] border border-[#EAE6D8]">
                Size:{" "}
                <strong className="text-[#292D22] font-medium">
                  {item.selectedSize}
                </strong>
              </span>
            )}
            {item.selectedColor && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#F7F5EC] border border-[#EAE6D8]">
                Color:{" "}
                <strong className="text-[#292D22] font-medium">
                  {item.selectedColor}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Quantity Controls & Price */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#F7F5EC]">
          <div className="flex items-center gap-1 bg-[#F7F5EC] border border-[#EAE6D8] rounded-xl p-1">
            <button
              type="button"
              onClick={handleDecrease}
              disabled={item.quantity <= 1}
              aria-label="Decrease quantity"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white border border-[#EAE6D8] text-[#292D22] hover:bg-[#606B45] hover:text-white hover:border-[#606B45] disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-[#292D22] disabled:hover:border-[#EAE6D8] disabled:cursor-not-allowed flex items-center justify-center transition-all shadow-2xs active:scale-95"
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
            <span className="w-8 sm:w-10 text-center text-xs sm:text-sm font-semibold text-[#292D22] select-none">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={handleIncrease}
              aria-label="Increase quantity"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white border border-[#EAE6D8] text-[#292D22] hover:bg-[#606B45] hover:text-white hover:border-[#606B45] flex items-center justify-center transition-all shadow-2xs active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>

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
    </div>
  );
}
