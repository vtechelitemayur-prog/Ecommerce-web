"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag, Trash2, ArrowRight } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { products as staticProducts } from "@/data/products";
import { Button, Modal } from "@/components/ui";
import { EmptyState } from "@/components/feedback";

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
          const res = await fetch("/api/products?status=active&limit=100", {
            cache: "no-store",
          });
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
  const savedProducts = allProducts.filter(
    (p) =>
      wishlistIds.includes(p.id) ||
      wishlistIds.includes(p._id) ||
      wishlistIds.includes(String(p.id)) ||
      wishlistIds.includes(String(p._id))
  );

  return (
    <Modal
      isOpen={isWishlistOpen}
      onClose={closeWishlist}
      size="lg"
      title="Your Wishlist"
      description={`${savedProducts.length} saved item${savedProducts.length !== 1 ? "s" : ""}`}
      icon={
        <div className="w-8 h-8 rounded-xl bg-white border border-[#EAE6D8] flex items-center justify-center shrink-0">
          <Heart className="w-4 h-4 text-[#606B45] fill-[#606B45]" />
        </div>
      }
      bodyClassName="p-5"
      footer={
        savedProducts.length > 0 ? (
          <div className="w-full flex items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={closeWishlist}>
              Continue Browsing
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={openCheckout}
              leftIcon={<ShoppingBag className="w-3.5 h-3.5" />}
            >
              Open Bag
            </Button>
          </div>
        ) : null
      }
    >
      {savedProducts.length === 0 ? (
        <EmptyState
          bordered={false}
          icon={<Heart className="w-6 h-6" />}
          title="No saved items yet"
          description="Tap the heart icon on any piece you love to keep it handy here."
          action={
            <Button
              href="/products"
              size="sm"
              onClick={closeWishlist}
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Explore Collection
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {savedProducts.map((item) => {
            const itemUrl = `/products/${item.slug || item.id || item._id}`;
            const itemImg =
              item.image ||
              item.images?.[0] ||
              "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";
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
                  <Button
                    size="xs"
                    onClick={() => {
                      addToCart(
                        { ...item, id: item._id || item.id, image: itemImg },
                        1,
                        item.sizes?.[0] || "One Size",
                        item.colors?.[0] || null
                      );
                    }}
                    leftIcon={<ShoppingBag className="w-3.5 h-3.5" />}
                  >
                    <span className="hidden sm:inline">Add</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => toggleWishlist(item)}
                    aria-label={`Remove ${item.name} from wishlist`}
                    className="hover:text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
