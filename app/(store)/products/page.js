"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  ChevronDown,
  X,
  RotateCcw,
} from "lucide-react";
import { products, categories } from "@/data/products";
import ProductCard from "@/components/products/ProductCard";
import { useSearchParams } from "next/navigation";

function ProductListingContent() {
  const searchParams = useSearchParams();
  const urlCategory = searchParams.get("category") || "All";
  const urlSearch = searchParams.get("search") || "";

  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [priceRange, setPriceRange] = useState([0, 500]);
  const [sortBy, setSortBy] = useState("featured");
  const [showFilters, setShowFilters] = useState(false);
  const [productList, setProductList] = useState(products);

  // Sync live products from MongoDB API if available
  useEffect(() => {
    async function loadLiveProducts() {
      try {
        const res = await fetch("/api/products?limit=100&status=active", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.products)) {
            setProductList(data.products);
          }
        }
      } catch (e) {
        // Fallback to initial static array
      }
    }
    loadLiveProducts();
  }, []);

  // Sync URL params when navigating from Header/Search/Footer
  useEffect(() => {
    setSelectedCategory(urlCategory);
  }, [urlCategory]);

  useEffect(() => {
    setSearchQuery(urlSearch);
  }, [urlSearch]);

  const categoryOptions = ["All", ...categories.map((c) => c.name)];

  const activeFilterCount =
    (selectedCategory !== "All" ? 1 : 0) +
    (priceRange[1] < 500 ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const filtered = useMemo(() => {
    let result = [...productList];

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t?.toLowerCase().includes(q))
      );
    }

    if (selectedCategory !== "All") {
      result = result.filter((p) => p.category === selectedCategory);
    }

    result = result.filter(
      (p) => p.price >= priceRange[0] && p.price <= priceRange[1],
    );

    switch (sortBy) {
      case "price-asc":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        result.sort((a, b) => b.price - a.price);
        break;
      case "rating":
        result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case "newest":
        result.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        break;
      default:
        result.sort((a, b) => ((b.isFeatured || b.featured) ? 1 : 0) - ((a.isFeatured || a.featured) ? 1 : 0));
    }

    return result;
  }, [searchQuery, selectedCategory, priceRange, sortBy]);

  const resetAllFilters = () => {
    setSearchQuery("");
    setSelectedCategory("All");
    setPriceRange([0, 500]);
    setSortBy("featured");
  };

  return (
    <div className="min-h-screen bg-[#F7F5EC]">
      {/* Page Header */}
      <div className="bg-white border-b border-[#EAE6D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <div className="flex items-center gap-2 text-xs text-[#77796D] mb-3">
            <Link href="/" className="hover:text-[#292D22] transition-colors">
              Home
            </Link>
            <span>/</span>
            <span className="text-[#292D22] font-medium">Shop All</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#292D22]">
                {selectedCategory === "All"
                  ? "All Collection"
                  : selectedCategory}
              </h1>
              <p className="text-[#77796D] text-sm mt-1">
                Crafted wardrobe essentials designed for timeless versatility.
              </p>
            </div>
            <span className="inline-flex items-center self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-[#F7F5EC] border border-[#EAE6D8] text-xs font-medium text-[#414B30]">
              {filtered.length} {filtered.length === 1 ? "product" : "products"}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search + Filter + Sort Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#606B45]" />
            <input
              type="text"
              placeholder="Search products by name, fabric, or style…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 bg-white border border-[#EAE6D8] rounded-xl text-sm text-[#292D22] placeholder-[#77796D] outline-none focus:border-[#606B45] focus:ring-2 focus:ring-[#606B45]/15 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[#F7F5EC] text-[#77796D] hover:text-[#292D22]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-all ${
                showFilters || activeFilterCount > 0
                  ? "bg-[#606B45] text-white border-[#606B45]"
                  : "bg-white border-[#EAE6D8] text-[#292D22] hover:border-[#606B45]"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="bg-white/25 text-white text-[10px] px-1.5 py-0.2 rounded-full font-semibold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div className="relative flex-1 sm:flex-initial">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort products"
                className="w-full appearance-none pl-3 sm:pl-4 pr-8 sm:pr-10 py-2.5 bg-white border border-[#EAE6D8] rounded-xl text-xs sm:text-sm text-[#292D22] font-medium hover:border-[#606B45] transition-colors outline-none focus:ring-2 focus:ring-[#606B45]/15"
              >
                <option value="featured">Sort: Featured</option>
                <option value="newest">Sort: Newest</option>
                <option value="price-asc">Price: Low–High</option>
                <option value="price-desc">Price: High–Low</option>
                <option value="rating">Top Rated</option>
              </select>
              <ChevronDown className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77796D] pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Collapsible Filter Panel */}
        {showFilters && (
          <div className="bg-white border border-[#EAE6D8] rounded-2xl p-5 sm:p-6 mb-6 shadow-xs animate-slide-up">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#F7F5EC]">
              <h2 className="text-sm font-semibold text-[#292D22]">
                Refine Results
              </h2>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#606B45] hover:text-[#414B30]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset All
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Category filter */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77796D] mb-3">
                  Category
                </h3>
                <div className="flex flex-wrap gap-2">
                  {categoryOptions.map((cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                        selectedCategory === cat
                          ? "bg-[#606B45] text-white shadow-2xs"
                          : "bg-[#F7F5EC] text-[#77796D] border border-[#EAE6D8] hover:border-[#606B45] hover:text-[#292D22]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price filter */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77796D]">
                    Price Limit
                  </h3>
                  <span className="text-xs font-semibold text-[#606B45] bg-[#F7F5EC] border border-[#EAE6D8] px-2.5 py-0.5 rounded-full">
                    Up to ${priceRange[1]}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={500}
                  step={10}
                  value={priceRange[1]}
                  onChange={(e) => setPriceRange([0, Number(e.target.value)])}
                  className="w-full accent-[#606B45]"
                />
                <div className="flex justify-between text-[11px] text-[#77796D] mt-1.5">
                  <span>$0</span>
                  <span>$250</span>
                  <span>$500</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Category Quick-Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-7 scrollbar-hide">
          {categoryOptions.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium transition-all ${
                selectedCategory === cat
                  ? "bg-[#606B45] text-white shadow-xs"
                  : "bg-white text-[#77796D] border border-[#EAE6D8] hover:border-[#606B45] hover:text-[#292D22]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#EAE6D8] rounded-3xl text-center py-20 px-4 shadow-xs">
            <div className="w-16 h-16 bg-[#F7F5EC] border border-[#EAE6D8] rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-7 h-7 text-[#858E69]" />
            </div>
            <h3 className="text-xl font-semibold text-[#292D22] mb-2">
              No matching pieces found
            </h3>
            <p className="text-[#77796D] text-sm max-w-sm mx-auto mb-6">
              Try clearing your filters or adjusting your search keywords to
              explore more items.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mp-btn-primary px-6 py-3 text-sm inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {filtered.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ProductsLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[#F7F5EC]">
      <div className="bg-white border-b border-[#EAE6D8] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-3 animate-pulse">
          <div className="h-3 w-28 bg-[#EAE6D8] rounded" />
          <div className="h-9 w-56 bg-[#EAE6D8] rounded-xl" />
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-[#EAE6D8] overflow-hidden animate-pulse"
          >
            <div className="aspect-[4/5] max-h-[220px] bg-[#EAE6D8]" />
            <div className="p-4 space-y-2.5">
              <div className="h-3 w-16 bg-[#EAE6D8] rounded" />
              <div className="h-4 w-3/4 bg-[#EAE6D8] rounded" />
              <div className="h-4 w-1/3 bg-[#EAE6D8] rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsLoadingSkeleton />}>
      <ProductListingContent />
    </Suspense>
  );
}
