"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Truck,
  RefreshCw,
  Shield,
  ArrowLeft,
  Heart,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { products } from "@/data/products";
import { useCart } from "@/contexts/CartContext";
import AddToCart from "@/components/products/AddToCart";
import ProductCard from "@/components/products/ProductCard";
import ProductCouponOffers from "@/components/products/ProductCouponOffers";
import ProductReviewsSection from "@/components/reviews/ProductReviewsSection";
import StarRating from "@/components/reviews/StarRating";
import { Badge, Breadcrumb, Button, Card } from "@/components/ui";
import { Container } from "@/components/layout";
import { QuantityStepper } from "@/components/forms";
import {
  getAvailableProductStock,
  getFirstAvailableProductVariant,
} from "@/utils/product-inventory";

export default function ProductDetailClient({ product, relatedProducts: initialRelated = [] }) {
  const router = useRouter();
  const { addToCart, openCheckout, toggleWishlist, isWishlisted } = useCart();
  const [selectedImage, setSelectedImage] = useState(0);
  const firstAvailableVariant = getFirstAvailableProductVariant(product);
  const [selectedSize, setSelectedSize] = useState(
    firstAvailableVariant?.size || product.sizes?.[0] || "",
  );
  const [selectedColor, setSelectedColor] = useState(
    firstAvailableVariant?.color || product.colors?.[0] || "",
  );
  const [quantity, setQuantity] = useState(1);
  const [reviewSummary, setReviewSummary] = useState({
    averageRating: Number(product.rating) || 0,
    totalReviews: Number(product.numReviews ?? product.reviews) || 0,
  });

  useEffect(() => {
    const refreshInventory = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refreshInventory);

    return () => {
      document.removeEventListener("visibilitychange", refreshInventory);
    };
  }, [router]);

  const handleSummaryChange = useCallback((nextSummary) => {
    if (!nextSummary) return;
    const nextAvg = Number(nextSummary.averageRating) || 0;
    const nextTotal = Number(nextSummary.totalReviews) || 0;
    setReviewSummary((current) =>
      current.averageRating === nextAvg && current.totalReviews === nextTotal
        ? current
        : { averageRating: nextAvg, totalReviews: nextTotal },
    );
  }, []);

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

  const availableStock = getAvailableProductStock(
    product,
    selectedSize,
    selectedColor,
  );
  const isOutOfStock = availableStock <= 0;

  useEffect(() => {
    setQuantity((current) =>
      availableStock > 0 ? Math.min(current, availableStock) : 1,
    );
  }, [availableStock]);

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
        <Container className="py-4 flex items-center justify-between gap-4">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Products", href: "/products" },
              {
                label: product.category,
                href: `/products?category=${encodeURIComponent(product.category)}`,
              },
              { label: product.name },
            ]}
          />

          <Link
            href="/products"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#606B45] hover:text-[#414B30] font-medium shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Shop
          </Link>
        </Container>
      </div>

      {/* Main Product Container */}
      <Container size="xl" className="pt-8">
        <Card radius="xl" padding="lg" className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 shadow-sm items-start">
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
                {product.isFeatured && (
                  <span className="bg-amber-600 text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full shadow-xs">
                    Featured
                  </span>
                )}
                {product.isBestSeller && (
                  <span className="bg-[#606B45] text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full shadow-xs">
                    Best Seller
                  </span>
                )}
                {product.isNewArrival && (
                  <span className="bg-[#414B30] text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full shadow-xs">
                    New Arrival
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
                  <CheckCircle2 className="w-3 h-3" />
                  {isOutOfStock
                    ? "Out of Stock"
                    : `${availableStock} in stock`}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold text-[#292D22] mb-3 leading-snug">
                {product.name}
              </h1>

              {/* Ratings */}
              <a
                href="#customer-reviews"
                className="inline-flex items-center gap-3 mb-5 group"
              >
                <StarRating
                  value={reviewSummary.averageRating}
                  size="md"
                  showValue={reviewSummary.totalReviews > 0 || reviewSummary.averageRating > 0}
                />
                <span className="text-xs text-[#77796D] group-hover:text-[#606B45] transition-colors">
                  {reviewSummary.totalReviews > 0
                    ? `(${reviewSummary.totalReviews} customer review${reviewSummary.totalReviews === 1 ? "" : "s"})`
                    : "(No reviews yet — Be the first to review)"}
                </span>
              </a>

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

              {/* Coupon Offers */}
              <div className="mb-5">
                <ProductCouponOffers
                  productId={product._id || product.id}
                  category={product.category}
                />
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
                        onClick={() => {
                          setSelectedColor(c);
                          setQuantity(1);
                        }}
                        disabled={
                          product.variants?.length > 0 &&
                          getAvailableProductStock(product, selectedSize, c) <= 0
                        }
                        className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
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
                        onClick={() => {
                          setSelectedSize(s);
                          const nextVariant = product.variants?.find(
                            (variant) =>
                              variant.size?.toLowerCase() === s.toLowerCase() &&
                              Number(variant.stock) > 0,
                          );
                          if (nextVariant) setSelectedColor(nextVariant.color);
                          setQuantity(1);
                        }}
                        disabled={
                          product.variants?.length > 0 &&
                          !product.variants.some(
                            (variant) =>
                              variant.size?.toLowerCase() === s.toLowerCase() &&
                              Number(variant.stock) > 0,
                          )
                        }
                        className={`min-w-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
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
                  <QuantityStepper
                    size="md"
                    value={quantity}
                    onDecrease={() => setQuantity((q) => Math.max(1, q - 1))}
                    onIncrease={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                    max={availableStock}
                    className="justify-between sm:justify-start"
                  />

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
                  <Button
                    variant="dark"
                    size="lg"
                    onClick={handleBuyNow}
                    disabled={isOutOfStock || quantity > availableStock}
                    leftIcon={<Zap className="w-4 h-4 text-[#858E69]" />}
                    className={isOutOfStock ? "bg-[#EAE6D8] text-[#77796D]" : undefined}
                  >
                    {isOutOfStock
                      ? "Out of Stock"
                      : quantity > availableStock
                        ? "Insufficient Stock"
                        : "Buy Now"}
                  </Button>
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
        </Card>

        {/* Customer Reviews & Ratings Section */}
        <ProductReviewsSection
          key={product._id || product.id}
          product={product}
          onSummaryChange={handleSummaryChange}
        />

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
                <ProductCard key={p.id || p._id} product={p} />
              ))}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
