"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import { products, categories as staticCategories } from "@/data/products";
import ProductCard from "@/components/products/ProductCard";
import { useSearchParams } from "next/navigation";
import { Badge, Button, Card, ProductCardSkeleton, Select, Skeleton, Tabs } from "@/components/ui";
import { Container, PageHeader } from "@/components/layout";
import { EmptyState } from "@/components/feedback";
import { SearchInput } from "@/components/forms";

function ProductListingContent() {
  const searchParams = useSearchParams();
  const urlCategory = searchParams.get("category") || "All";
  const urlSearch = searchParams.get("search") || "";

  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [priceRange, setPriceRange] = useState([0, 500]);
  const [sortBy, setSortBy] = useState("default");
  const [showFilters, setShowFilters] = useState(false);
  const [productList, setProductList] = useState(products);
  const [categoryList, setCategoryList] = useState(staticCategories);

  // Sync live products from MongoDB API if available
  useEffect(() => {
    let activeController = null;
    async function loadLiveProducts() {
      activeController?.abort();
      activeController = new AbortController();
      try {
        const res = await fetch("/api/products?limit=100&status=active", {
          cache: "no-store",
          signal: activeController.signal,
        });
        if (!res.ok) {
          throw new Error(`Product refresh failed with status ${res.status}`);
        }
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.products)) {
            setProductList(data.products);
          }
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Could not refresh storefront inventory:", error);
        }
      }
    }
    void loadLiveProducts();
    const refreshVisibleProducts = () => {
      if (document.visibilityState === "visible") {
        void loadLiveProducts();
      }
    };
    document.addEventListener("visibilitychange", refreshVisibleProducts);

    return () => {
      document.removeEventListener("visibilitychange", refreshVisibleProducts);
      activeController?.abort();
    };
  }, []);

  // Load active categories from MongoDB API (falls back to the static list).
  useEffect(() => {
    let cancelled = false;
    async function loadCategories() {
      try {
        const res = await fetch("/api/categories", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data.success && Array.isArray(data.categories) && data.categories.length > 0) {
          setCategoryList(data.categories);
        }
      } catch (error) {
        console.error("Could not load storefront categories:", error);
      }
    }
    void loadCategories();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync URL params when navigating from Header/Search/Footer
  useEffect(() => {
    setSelectedCategory(urlCategory);
  }, [urlCategory]);

  useEffect(() => {
    setSearchQuery(urlSearch);
  }, [urlSearch]);

  const categoryOptions = ["All", ...categoryList.map((c) => c.name)];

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
        // "default" preserves the admin merchandising order returned by the API.
        break;
    }

    return result;
  }, [productList, searchQuery, selectedCategory, priceRange, sortBy]);

  const resetAllFilters = () => {
    setSearchQuery("");
    setSelectedCategory("All");
    setPriceRange([0, 500]);
    setSortBy("default");
  };

  const categoryTabItems = categoryOptions.map((cat) => ({ id: cat, label: cat }));

  return (
    <div className="min-h-screen bg-[#F7F5EC]">
      {/* Page Header */}
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Shop All" },
        ]}
        title={selectedCategory === "All" ? "All Collection" : selectedCategory}
        subtitle="Crafted wardrobe essentials designed for timeless versatility."
        actions={
          <Badge variant="subtle" size="md">
            {filtered.length} {filtered.length === 1 ? "product" : "products"}
          </Badge>
        }
      />

      <Container className="py-8 sm:py-10">
        {/* Search + Filter + Sort Toolbar */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <SearchInput
            wrapperClassName="flex-1"
            placeholder="Search products by name, fabric, or style…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery("")}
          />

          <div className="grid grid-cols-2 sm:flex gap-2.5">
            <Button
              variant={showFilters || activeFilterCount > 0 ? "primary" : "outline"}
              size="md"
              onClick={() => setShowFilters(!showFilters)}
              leftIcon={<SlidersHorizontal className="w-4 h-4 shrink-0" />}
            >
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="bg-white/25 text-white text-[10px] px-1.5 py-0.2 rounded-full font-semibold">
                  {activeFilterCount}
                </span>
              )}
            </Button>

            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              wrapperClassName="flex-1 sm:flex-initial"
            >
              <option value="default">Sort: Recommended</option>
              <option value="newest">Sort: Newest</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
              <option value="rating">Top Rated</option>
            </Select>
          </div>
        </div>

        {/* Collapsible Filter Panel */}
        {showFilters && (
          <Card padding="md" className="mb-6 shadow-xs animate-slide-up">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#F7F5EC]">
              <h2 className="text-sm font-semibold text-[#292D22]">
                Refine Results
              </h2>
              {activeFilterCount > 0 && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={resetAllFilters}
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  className="text-[#606B45]"
                >
                  Reset All
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Category filter */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77796D] mb-3">
                  Category
                </h3>
                <Tabs
                  items={categoryTabItems}
                  value={selectedCategory}
                  onChange={setSelectedCategory}
                  className="flex-wrap"
                />
              </div>

              {/* Price filter */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#77796D]">
                    Price Limit
                  </h3>
                  <Badge variant="subtle" size="sm" className="text-[#606B45]">
                    Up to ${priceRange[1]}
                  </Badge>
                </div>
                <input
                  type="range"
                  min={0}
                  max={500}
                  step={10}
                  value={priceRange[1]}
                  onChange={(e) => setPriceRange([0, Number(e.target.value)])}
                  aria-label="Price limit"
                  className="w-full accent-[#606B45]"
                />
                <div className="flex justify-between text-[11px] text-[#77796D] mt-1.5">
                  <span>$0</span>
                  <span>$250</span>
                  <span>$500</span>
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Category Quick-Tabs */}
        <Tabs
          items={categoryTabItems}
          value={selectedCategory}
          onChange={setSelectedCategory}
          className="pb-2 mb-7"
        />

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="w-7 h-7" />}
            title="No matching pieces found"
            description="Try clearing your filters or adjusting your search keywords to explore more items."
            action={
              <Button
                onClick={resetAllFilters}
                size="md"
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                Reset All Filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {filtered.map((p) => (
              <ProductCard key={p.id || p._id} product={p} />
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}

function ProductsLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-[#F7F5EC]">
      <div className="bg-white border-b border-[#EAE6D8] py-10 px-4 sm:px-6 lg:px-8">
        <Container className="space-y-3 px-0 sm:px-0 lg:px-0">
          <Skeleton className="h-3 w-28 rounded" />
          <Skeleton className="h-9 w-56" />
        </Container>
      </div>
      <Container className="py-8 sm:py-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
        {[...Array(8)].map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </Container>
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
