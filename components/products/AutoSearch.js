"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Search, X, Star, ArrowRight, TrendingUp, Tag } from "lucide-react";
import { products as staticProducts, categories } from "@/data/products";

const POPULAR_SEARCHES = [
  "Linen Blazer",
  "Trench Coat",
  "Merino Sweater",
  "Tote Bag",
  "Suede Boots",
  "Slip Dress",
];

export default function AutoSearch({ isOpen, onClose }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [liveProducts, setLiveProducts] = useState([]);
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  // Load active products from MongoDB API when opened
  useEffect(() => {
    if (isOpen) {
      async function fetchActiveProducts() {
        try {
          const res = await fetch("/api/products?status=active&limit=100", { cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            if (data.success && Array.isArray(data.products)) {
              setLiveProducts(data.products);
            }
          }
        } catch (e) {
          // Keep static fallback
        }
      }
      fetchActiveProducts();
      setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
    } else {
      setQuery("");
    }
  }, [isOpen]);

  // Close on Escape or click outside
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  // Real-time matching using MongoDB products when available, falling back to static
  const catalog = liveProducts.length > 0 ? liveProducts : staticProducts;

  const matchingProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    return catalog.filter((p) => {
      const matchName = p.name?.toLowerCase().includes(q);
      const matchCategory = p.category?.toLowerCase().includes(q);
      const matchTags = (p.tags || []).some((t) => t?.toLowerCase().includes(q));
      return matchName || matchCategory || matchTags;
    });
  }, [query, catalog]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (query.trim()) {
      onClose();
      router.push(`/products?search=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleSelectProduct = (product) => {
    onClose();
    router.push(`/products/${product.slug || product.id || product._id}`);
  };

  const handleQuickTagClick = (tag) => {
    setQuery(tag);
    inputRef.current?.focus();
  };

  if (!isOpen) return null;

  return (
    <div className="relative z-50 w-full">
      <div
        ref={containerRef}
        className="w-full bg-white rounded-2xl border border-[#EAE6D8] shadow-2xl overflow-hidden animate-slide-up"
      >
        {/* Search Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="relative flex items-center px-4 py-3 border-b border-[#EAE6D8] bg-[#F7F5EC]/70"
        >
          <Search className="w-4 h-4 text-[#606B45] mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clothing, outerwear, accessories by name or category…"
            className="w-full bg-transparent text-sm text-[#292D22] placeholder-[#77796D] outline-none font-normal"
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-1.5 text-[#77796D] hover:text-[#292D22] hover:bg-[#EAE6D8] rounded-full mr-1 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="px-2.5 py-1 text-[11px] text-[#77796D] hover:text-[#292D22] bg-white border border-[#EAE6D8] hover:border-[#858E69] rounded-lg transition-colors shrink-0 font-medium ml-1"
          >
            Esc
          </button>
        </form>

        {/* Live Auto-Search Results or Suggestions */}
        <div className="max-h-[68vh] sm:max-h-[390px] overflow-y-auto p-3 sm:p-4">
          {query.trim().length > 0 ? (
            matchingProducts.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#77796D] px-1 pb-2 border-b border-[#F7F5EC]">
                  <span>
                    Found{" "}
                    <strong className="text-[#292D22] font-semibold">
                      {matchingProducts.length}
                    </strong>{" "}
                    matching item{matchingProducts.length !== 1 ? "s" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="text-[#606B45] hover:text-[#414B30] font-medium flex items-center gap-1 transition-colors"
                  >
                    View all in store <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="divide-y divide-[#F7F5EC]">
                  {matchingProducts.slice(0, 6).map((product) => {
                    const discount = product.originalPrice
                      ? Math.round(
                          ((product.originalPrice - product.price) /
                            product.originalPrice) *
                            100
                        )
                      : null;

                    return (
                      <button
                        type="button"
                        key={product.id || product._id}
                        onClick={() => handleSelectProduct(product)}
                        className="w-full text-left flex items-center gap-3.5 p-2.5 rounded-xl hover:bg-[#F7F5EC] transition-all group"
                      >
                        <div className="relative w-12 h-14 rounded-lg overflow-hidden bg-[#EAE6D8] shrink-0 border border-[#EAE6D8]">
                          <Image
                            src={product.image || product.images?.[0] || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80"}
                            alt={product.name}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                            unoptimized
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] text-[#858E69] font-semibold uppercase tracking-wider">
                              {product.category}
                            </span>
                            {product.bestseller && (
                              <span className="text-[9px] bg-[#606B45] text-white px-1.5 py-0.5 rounded-full font-medium">
                                Best Seller
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs sm:text-sm font-medium text-[#292D22] group-hover:text-[#606B45] transition-colors truncate">
                            {product.name}
                          </h4>
                          <div className="flex items-center gap-1 text-[11px] text-[#77796D] mt-0.5">
                            <Star className="w-3 h-3 fill-[#606B45] text-[#606B45]" />
                            <span>{product.rating}</span>
                            <span>•</span>
                            <span>{product.reviews} reviews</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-xs sm:text-sm font-semibold text-[#292D22]">
                            ${product.price.toFixed(2)}
                          </p>
                          {discount && (
                            <span className="text-[10px] text-[#606B45] font-semibold">
                              -{discount}%
                            </span>
                          )}
                        </div>

                        <ArrowRight className="w-4 h-4 text-[#77796D] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    );
                  })}
                </div>

                {matchingProducts.length > 6 && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="w-full mt-2 py-2.5 text-center text-xs font-medium text-[#606B45] hover:bg-[#F7F5EC] rounded-xl transition-colors border border-[#EAE6D8]"
                  >
                    See all {matchingProducts.length} results for &ldquo;{query}&rdquo; →
                  </button>
                )}
              </div>
            ) : (
              <div className="py-6 text-center">
                <p className="text-xs text-[#77796D] mb-1">
                  No products found for &ldquo;
                  <span className="text-[#292D22] font-medium">{query}</span>&rdquo;
                </p>
                <p className="text-[11px] text-[#77796D] mb-4">
                  Check your spelling or explore trending searches below.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5 max-w-sm mx-auto">
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleQuickTagClick(term)}
                      className="px-2.5 py-1 rounded-lg text-xs bg-[#F7F5EC] hover:bg-[#EAE6D8] text-[#292D22] transition-colors border border-[#EAE6D8]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )
          ) : (
            <div className="space-y-4 py-1">
              <div>
                <p className="text-[11px] text-[#858E69] uppercase tracking-wider font-semibold mb-2 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#606B45]" /> Trending Searches
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleQuickTagClick(term)}
                      className="px-3 py-1.5 rounded-xl text-xs bg-[#F7F5EC] hover:bg-[#EAE6D8] text-[#292D22] transition-colors border border-[#EAE6D8]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] text-[#858E69] uppercase tracking-wider font-semibold mb-2 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#606B45]" /> Browse by Category
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.slice(0, 6).map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => {
                        onClose();
                        router.push(
                          `/products?category=${encodeURIComponent(cat.name)}`
                        );
                      }}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-[#F7F5EC]/80 hover:bg-[#EAE6D8] text-left transition-colors border border-[#EAE6D8]"
                    >
                      <div className="relative w-8 h-8 rounded-lg overflow-hidden bg-[#EAE6D8] shrink-0">
                        <Image
                          src={cat.image}
                          alt={cat.name}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                      <span className="text-xs font-medium text-[#292D22] truncate">
                        {cat.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
