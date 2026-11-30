"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { X, Heart, ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { products as staticProducts } from "@/data/products";

export default function WishlistModal() {
  const {
    wishlistIds,
    isWishlistOpen,
    closeWishlist,
    toggleWishlist,
    addToCart,
    openCheckout,
  } = useCart();

  const [liveProducts, setLiveProducts] = useState([]);

  useEffect(() => {
    if (isWishlistOpen) {
      async function loadLiveProducts() {
        try {
          const res = await fetch("/api/products?status=active&limit=100", { cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            if (data.success && Array.isArray(data.products)) {
              setLiveProducts(data.products);
            }
          }
        } catch (e) {}
      }
      loadLiveProducts();
    }
  }, [isWishlistOpen]);

  const allProducts = liveProducts.length > 0 ? liveProducts : staticProducts;
  const savedProducts = allProducts.filter((p) =>
    wishlistIds.includes(p.id) ||
    wishlistIds.includes(p._id) ||
    wishlistIds.includes(String(p.id)) ||
    wishlistIds.includes(String(p._id))
  );

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape" && isWishlistOpen) {
        closeWishlist();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isWishlistOpen, closeWishlist]);

  if (!isWishlistOpen) return null;

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 animate-fade-in">
      {/* Backdrop */}
      <div
        onClick={closeWishlist}
        aria-hidden="true"
        className="absolute inset-0 bg-[#292D22]/55 backdrop-blur-sm"
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Saved Wishlist"
        className="relative z-10 w-full max-w-lg bg-white rounded-2xl border border-[#EAE6D8] shadow-2xl overflow-hidden animate-slide-up flex flex-col max-h-[82vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE6D8] bg-[#F7F5EC]/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white border border-[#EAE6D8] flex items-center justify-center">
              <Heart className="w-4 h-4 text-[#606B45] fill-[#606B45]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#292D22] font-heading">
                Your Wishlist
              </h2>
              <p className="text-xs text-[#77796D]">
                {savedProducts.length} saved item{savedProducts.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeWishlist}
            aria-label="Close wishlist"
            className="w-8 h-8 rounded-full bg-white border border-[#EAE6D8] flex items-center justify-center text-[#77796D] hover:text-[#292D22] hover:border-[#606B45] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {savedProducts.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-14 h-14 bg-[#F7F5EC] border border-[#EAE6D8] rounded-full flex items-center justify-center mx-auto mb-3 text-[#858E69]">
                <Heart className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-[#292D22] mb-1">
                No saved items yet
              </h3>
              <p className="text-xs text-[#77796D] max-w-xs mx-auto mb-5">
                Tap the heart icon on any piece you love to keep it handy here.
              </p>
              <Link
                href="/products"
                onClick={closeWishlist}
                className="inline-flex items-center gap-2 mp-btn-primary px-5 py-2.5 text-xs"
              >
                Explore Collection <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {savedProducts.map((item) => {
                const itemUrl = `/products/${item.slug || item.id || item._id}`;
                const itemImg = item.image || item.images?.[0] || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";
                return (
                  <div
                    key={item.id || item._id}
                    className="flex items-center gap-3.5 p-3 rounded-xl bg-[#F7F5EC]/50 border border-[#EAE6D8] hover:border-[#858E69]/60 transition-colors"
                  >
                    <Link
                      href={itemUrl}
                      onClick={closeWishlist}
                      className="relative w-16 h-20 rounded-lg overflow-hidden bg-[#EAE6D8] shrink-0"
                    >
                      <Image
                        src={itemImg}
                        alt={item.name || "Product"}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </Link>

                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[#858E69]">
                        {item.category}
                      </span>
                      <Link
                        href={itemUrl}
                        onClick={closeWishlist}
                        className="block text-sm font-medium text-[#292D22] hover:text-[#606B45] truncate transition-colors"
                      >
                        {item.name}
                      </Link>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-sm font-semibold text-[#292D22]">
                          ${(item.price || 0).toFixed(2)}
                        </span>
                        {item.originalPrice && (
                          <span className="text-xs text-[#77796D] line-through">
                            ${item.originalPrice.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          addToCart(
                            { ...item, id: item._id || item.id, image: itemImg },
                            1,
                            item.sizes?.[0] || "One Size",
                            item.colors?.[0] || null
                          );
                        }}
                        className="px-3 py-2 rounded-lg bg-[#606B45] hover:bg-[#414B30] text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(item)}
                        aria-label={`Remove ${item.name} from wishlist`}
                        className="p-2 rounded-lg text-[#77796D] hover:text-red-500 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {savedProducts.length > 0 && (
          <div className="px-6 py-3.5 border-t border-[#EAE6D8] bg-[#F7F5EC]/60 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={closeWishlist}
              className="text-xs font-medium text-[#77796D] hover:text-[#292D22] transition-colors"
            >
              Continue Browsing
            </button>
            <button
              type="button"
              onClick={openCheckout}
              className="mp-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Open Bag
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
