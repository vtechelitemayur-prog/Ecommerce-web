"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Star,
  Truck,
  RefreshCw,
  Shield,
  ArrowLeft,
  Heart,
  Zap,
  Minus,
  Plus,
  CheckCircle2,
} from "lucide-react";
import { products } from "@/data/products";
import { useCart } from "@/contexts/CartContext";
import AddToCart from "@/components/products/AddToCart";
import ProductCard from "@/components/products/ProductCard";

export default function ProductDetailClient({ product, relatedProducts: initialRelated = [] }) {
  const { addToCart, openCheckout, toggleWishlist, isWishlisted } = useCart();
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || "");
  const [selectedColor, setSelectedColor] = useState(product.colors?.[0] || "");
  const [quantity, setQuantity] = useState(1);

  const wishlisted = isWishlisted(product.id);
  const images =
    product.images && product.images.length > 0
      ? product.images
      : [product.image || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80"];

  const relatedProducts = initialRelated.length > 0
    ? initialRelated
    : products
        .filter((p) => p.category === product.category && p.id !== product.id)
        .slice(0, 4);

  const isOutOfStock = product.stock !== undefined && product.stock <= 0;

  const discount = product.originalPrice
    ? Math.round(
        ((product.originalPrice - product.price) / product.originalPrice) * 100,
      )
    : null;

  const handleBuyNow = () => {
    addToCart(product, quantity, selectedSize, selectedColor);
    openCheckout();
  };

  return (
    <div className="min-h-screen bg-[#F7F5EC] pb-20">
      {/* Breadcrumb Bar */}
      <div className="bg-white border-b border-[#EAE6D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[#77796D] overflow-hidden">
            <Link
              href="/"
              className="hover:text-[#292D22] transition-colors shrink-0"
            >
              Home
            </Link>
            <span>/</span>
            <Link
              href="/products"
              className="hover:text-[#292D22] transition-colors shrink-0"
            >
              Products
            </Link>
            <span>/</span>
            <Link
              href={`/products?category=${encodeURIComponent(product.category)}`}
              className="hover:text-[#292D22] transition-colors shrink-0"
            >
              {product.category}
            </Link>
            <span>/</span>
            <span className="text-[#292D22] font-medium truncate">
              {product.name}
            </span>
          </div>

          <Link
            href="/products"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#606B45] hover:text-[#414B30] font-medium shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Shop
          </Link>
        </div>
      </div>

      {/* Main Product Container */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 bg-white rounded-3xl border border-[#EAE6D8] p-5 sm:p-8 lg:p-10 shadow-sm items-start">
          {/* Left Column: Image Gallery */}
          <div className="md:col-span-5 flex flex-col items-center space-y-3.5 w-full">
            <div className="group relative w-full max-w-[340px] aspect-[4/5] rounded-2xl overflow-hidden bg-[#EAE6D8] border border-[#EAE6D8] shadow-xs">
              <Image
                src={images[selectedImage] || product.image}
                alt={product.name}
                fill
                priority
                className="object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-out"
                unoptimized
              />

              {/* Badges */}
              <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
                {product.bestseller && (
                  <span className="bg-[#606B45] text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full shadow-xs">
                    Best Seller
                  </span>
                )}
                {discount && (
                  <span className="bg-[#292D22] text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full shadow-xs">
                    Save {discount}%
                  </span>
                )}
              </div>

              {/* Persistent Wishlist Toggle */}
              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                aria-label={
                  wishlisted ? "Remove from wishlist" : "Add to wishlist"
                }
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 hover:bg-white border border-[#EAE6D8] flex items-center justify-center text-[#77796D] hover:text-red-500 shadow-sm transition-all"
              >
                <Heart
                  className={`w-4 h-4 ${
                    wishlisted ? "fill-red-500 text-red-500" : ""
                  }`}
                />
              </button>
            </div>

            {images.length > 1 && (
              <div className="flex justify-center gap-2.5 overflow-x-auto pb-1 w-full max-w-[340px]">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`relative w-16 h-20 rounded-xl overflow-hidden border-2 transition-all shrink-0 bg-[#EAE6D8] ${
                      selectedImage === idx
                        ? "border-[#606B45] shadow-xs"
                        : "border-[#EAE6D8] opacity-70 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={img}
                      alt={`Preview ${idx + 1}`}
                      fill
                      className="object-cover object-center"
                      unoptimized
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Details, Selectors & Actions */}
          <div className="md:col-span-7 flex flex-col justify-between pt-1">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs uppercase tracking-widest text-[#858E69] font-semibold">
                  {product.category}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#606B45] bg-[#F7F5EC] border border-[#EAE6D8] px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3 h-3" /> In Stock
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold text-[#292D22] mb-3 leading-snug">
                {product.name}
              </h1>

              {/* Ratings */}
              <div className="flex items-center gap-3 mb-5">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.floor(product.rating)
                          ? "fill-[#606B45] text-[#606B45]"
                          : "text-[#EAE6D8] fill-[#EAE6D8]"
                      }`}
                    />
                  ))}
                  <span className="text-xs font-semibold ml-1 text-[#292D22]">
                    {product.rating}
                  </span>
                </div>
                <span className="text-xs text-[#77796D]">
                  ({product.reviews} verified reviews)
                </span>
              </div>

              {/* Price Block */}
              <div className="flex items-baseline gap-3 mb-5 pb-5 border-b border-[#EAE6D8]">
                <span className="font-heading text-3xl font-bold text-[#292D22]">
                  ${product.price.toFixed(2)}
                </span>
                {product.originalPrice && (
                  <>
                    <span className="text-base text-[#77796D] line-through">
                      ${product.originalPrice.toFixed(2)}
                    </span>
                    <span className="text-xs font-semibold text-[#606B45] bg-[#F7F5EC] border border-[#EAE6D8] px-2.5 py-0.5 rounded-full">
                      {discount}% OFF
                    </span>
                  </>
                )}
              </div>

              <p className="text-sm text-[#77796D] leading-relaxed mb-6">
                {product.description}
              </p>

              {/* Color Selector */}
              {product.colors && product.colors.length > 0 && (
                <div className="mb-5">
                  <p className="text-xs font-semibold text-[#292D22] mb-2.5">
                    Color:{" "}
                    <span className="text-[#606B45] font-medium">
                      {selectedColor}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.colors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSelectedColor(c)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-all ${
                          selectedColor === c
                            ? "bg-[#292D22] text-white border-[#292D22] shadow-2xs"
                            : "bg-[#F7F5EC] text-[#292D22] border-[#EAE6D8] hover:border-[#606B45]"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Size Selector */}
              {product.sizes && product.sizes.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2.5">
                    <p className="text-xs font-semibold text-[#292D22]">
                      Size:{" "}
                      <span className="text-[#606B45] font-medium">
                        {selectedSize}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSelectedSize(s)}
                        className={`min-w-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-all ${
                          selectedSize === s
                            ? "bg-[#606B45] text-white border-[#606B45] shadow-2xs"
                            : "bg-[#F7F5EC] text-[#292D22] border-[#EAE6D8] hover:border-[#606B45]"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity Selector + Add to Bag & Buy Now */}
              <div className="space-y-3 pt-5 border-t border-[#EAE6D8]">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  {/* Quantity Stepper */}
                  <div className="flex items-center justify-between sm:justify-start bg-[#F7F5EC] border border-[#EAE6D8] rounded-xl p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 rounded-lg bg-white border border-[#EAE6D8] text-[#292D22] hover:bg-[#606B45] hover:text-white disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-[#292D22] flex items-center justify-center transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-4 text-sm font-semibold text-[#292D22] min-w-[2.75rem] text-center">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      aria-label="Increase quantity"
                      className="w-9 h-9 rounded-lg bg-white border border-[#EAE6D8] text-[#292D22] hover:bg-[#606B45] hover:text-white flex items-center justify-center transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Add to Bag */}
                  <div className="flex-1">
                    <AddToCart
                      product={product}
                      selectedSize={selectedSize}
                      selectedColor={selectedColor}
                      quantity={quantity}
                    />
                  </div>

                  {/* Buy Now */}
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    disabled={isOutOfStock}
                    className={`sm:w-auto px-6 py-3.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-all shadow-xs active:scale-[0.985] ${
                      isOutOfStock
                        ? "bg-[#EAE6D8] text-[#77796D] cursor-not-allowed opacity-60"
                        : "bg-[#292D22] hover:bg-[#414B30] text-white"
                    }`}
                  >
                    <Zap className="w-4 h-4 text-[#858E69]" />
                    <span>{isOutOfStock ? "Out of Stock" : "Buy Now"}</span>
                  </button>
                </div>
              </div>

              {/* Specifications Table */}
              <div className="mt-7 bg-[#F7F5EC]/70 border border-[#EAE6D8] rounded-2xl p-4 sm:p-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#292D22] mb-3">
                  Product Specifications
                </h3>
                <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
                  <div className="text-[#77796D]">Category</div>
                  <div className="font-medium text-[#292D22]">
                    {product.category}
                  </div>
                  <div className="text-[#77796D]">Available Colors</div>
                  <div className="font-medium text-[#292D22]">
                    {product.colors?.join(", ") || "Standard"}
                  </div>
                  <div className="text-[#77796D]">Available Sizes</div>
                  <div className="font-medium text-[#292D22]">
                    {product.sizes?.join(", ") || "One Size"}
                  </div>
                  <div className="text-[#77796D]">Care</div>
                  <div className="font-medium text-[#292D22]">
                    Gentle wash / Dry clean recommended
                  </div>
                </div>
              </div>
            </div>

            {/* Trust Guarantees */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-6 mt-6 border-t border-[#EAE6D8]">
              {[
                { icon: Truck, title: "Free Shipping", sub: "Over $150" },
                { icon: RefreshCw, title: "30-Day Return", sub: "Hassle-free" },
                { icon: Shield, title: "100% Genuine", sub: "Ethically made" },
              ].map(({ icon: Icon, title, sub }) => (
                <div
                  key={title}
                  className="flex flex-col items-center text-center p-2 sm:p-3 rounded-xl bg-[#F7F5EC]/60 border border-[#EAE6D8]/70"
                >
                  <Icon className="w-4 h-4 text-[#606B45] mb-1" />
                  <p className="text-[11px] sm:text-xs font-semibold text-[#292D22] font-heading leading-tight">
                    {title}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#77796D] mt-0.5">
                    {sub}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-14 sm:mt-20">
            <div className="flex items-end justify-between mb-6">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-[#606B45]">
                  Complete the Look
                </span>
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] mt-1">
                  You Might Also Like
                </h2>
              </div>
              <Link
                href="/products"
                className="text-xs font-medium text-[#606B45] hover:text-[#414B30]"
              >
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
