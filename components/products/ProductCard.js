"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star, Heart, ShoppingBag, Check, Tag } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { Badge, Button } from "@/components/ui";
import {
  getAvailableProductStock,
  getFirstAvailableProductVariant,
} from "@/utils/product-inventory";
import { usePublicCoupons, getCouponsForProduct, discountLabel } from "@/hooks/usePublicCoupons";

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isWishlisted } = useCart();
  const { coupons } = usePublicCoupons();
  const [added, setAdded] = useState(false);
  const wishlisted = isWishlisted(product.id || product._id);
  const productUrl = `/products/${product.slug || product.id || product._id}`;
  const productImage = product.image || product.images?.[0] || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";
  const availableVariant = getFirstAvailableProductVariant(product);
  const selectedSize = availableVariant?.size || product.sizes?.[0] || "One Size";
  const selectedColor = availableVariant?.color || product.colors?.[0] || null;
  const isOutOfStock =
    getAvailableProductStock(product, selectedSize, selectedColor) <= 0;

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    addToCart(
      { ...product, id: product._id || product.id, image: productImage },
      1,
      selectedSize,
      selectedColor
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist({ ...product, id: product._id || product.id, image: productImage });
  };

  const discount = product.originalPrice
    ? Math.round(
        ((product.originalPrice - product.price) / product.originalPrice) * 100
      )
    : null;

  const productId = product._id || product.id;
  const reviewCount = Number(product.numReviews ?? product.reviews) || 0;
  const ratingValue = Number(product.rating) || 0;
  const hasRatings = reviewCount > 0 || ratingValue > 0;
  const eligibleCoupons = getCouponsForProduct(coupons, productId, product.category);
  const topCoupon = eligibleCoupons[0] ?? null;

  return (
    <div className="group mp-card overflow-hidden flex flex-col h-full rounded-2xl border border-[#EAE6D8] bg-white transition-all duration-300 hover:shadow-md">
      {/* Uniform Aspect-Ratio Image Container */}
      <div className="relative overflow-hidden aspect-[4/5] w-full bg-[#EAE6D8]">
        <Link
          href={productUrl}
          className="absolute inset-0 z-0 block"
          aria-label={`View ${product.name}`}
        >
          <Image
            src={productImage}
            alt={product.name || "Product"}
            fill
            className="object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            unoptimized
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 flex flex-col gap-1 pointer-events-none">
          {product.isFeatured && (
            <Badge variant="warning" size="xs" className="shadow-2xs">
              Featured
            </Badge>
          )}
          {product.isBestSeller && (
            <Badge variant="primary" size="xs" className="shadow-2xs">
              Best Seller
            </Badge>
          )}
          {product.isNewArrival && (
            <Badge variant="dark" size="xs" className="shadow-2xs">
              New Arrival
            </Badge>
          )}
          {discount && (
            <Badge variant="ink" size="xs" className="shadow-2xs">
              -{discount}%
            </Badge>
          )}
        </div>

        {/* Wishlist Toggle Button */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all duration-200 shadow-xs border ${
            wishlisted
              ? "bg-white border-red-200 opacity-100 scale-100"
              : "bg-white/90 hover:bg-white border-[#EAE6D8] opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
          }`}
        >
          <Heart
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors ${
              wishlisted ? "fill-red-500 text-red-500" : "text-[#77796D]"
            }`}
          />
        </button>

        {/* Desktop Quick Add Hover Bar */}
        <div className="hidden sm:block absolute bottom-0 left-0 right-0 z-10 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out">
          <button
            type="button"
            onClick={handleAddToCart}
            className={`w-full py-2 text-xs font-medium tracking-wide transition-colors flex items-center justify-center gap-1.5 ${
              added
                ? "bg-[#414B30] text-white"
                : "bg-[#606B45] hover:bg-[#414B30] text-white"
            }`}
          >
            {added ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Quick Add</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Product Information */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between">
        <Link href={productUrl} className="block">
          <p className="text-[10px] sm:text-[11px] text-[#858E69] font-semibold mb-0.5 tracking-wider uppercase truncate">
            {product.category}
          </p>
          <h3 className="text-[#292D22] font-medium text-xs sm:text-[13px] md:text-sm mb-1.5 line-clamp-2 min-h-[2.75em] leading-snug group-hover:text-[#606B45] transition-colors">
            {product.name}
          </h3>
          {isOutOfStock && (
            <p className="mb-1.5 text-[10px] font-medium text-red-700">
              Out of Stock
            </p>
          )}

          {/* Rating */}
          <div className="flex items-center gap-1 mb-2">
            <div className="flex items-center gap-0.5">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${
                    hasRatings && i < Math.round(ratingValue)
                      ? "fill-[#606B45] text-[#606B45]"
                      : "text-[#EAE6D8] fill-[#EAE6D8]"
                  }`}
                />
              ))}
            </div>
            <span className="text-[10px] sm:text-[11px] text-[#77796D]">
              {reviewCount > 0
                ? `${ratingValue.toFixed(1)} (${reviewCount})`
                : hasRatings
                  ? `${ratingValue.toFixed(1)}`
                  : "(0)"}
            </span>
          </div>
        </Link>

        {/* Coupon offer badge */}
        {topCoupon && (
          <div className="flex items-center gap-1 mb-1.5 px-0.5">
            <Tag className="w-2.5 h-2.5 text-[#606B45] shrink-0" />
            <span className="text-[10px] font-semibold text-[#606B45] truncate">
              {discountLabel(topCoupon)}{" "}
              <span className="font-mono tracking-wide">{topCoupon.code}</span>
            </span>
          </div>
        )}

        {/* Price & Add to Bag Action */}
        <div className="flex items-center justify-between gap-1.5 pt-2 mt-auto border-t border-[#F7F5EC]">
          <Link
            href={productUrl}
            className="flex items-baseline gap-1 min-w-0"
          >
            <span className="text-[#292D22] font-semibold text-xs sm:text-sm md:text-base font-heading">
              ${(product.price || 0).toFixed(2)}
            </span>
            {product.originalPrice && (
              <span className="text-[#77796D] text-[10px] sm:text-xs line-through">
                ${product.originalPrice.toFixed(2)}
              </span>
            )}
          </Link>

          <Button
            size="xs"
            variant={isOutOfStock ? "subtle" : added ? "secondary" : "subtle"}
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            aria-label={`Add ${product.name} to bag`}
            leftIcon={
              isOutOfStock ? null : added ? (
                <Check className="w-3 h-3" />
              ) : (
                <ShoppingBag className="w-3 h-3" />
              )
            }
            className={!isOutOfStock && !added ? "hover:bg-[#606B45] hover:text-white hover:border-[#606B45]" : undefined}
          >
            {isOutOfStock ? (
              <span>Out</span>
            ) : (
              <span className="hidden sm:inline">{added ? "Added" : "Add"}</span>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
