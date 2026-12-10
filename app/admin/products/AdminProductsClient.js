"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import {
  Plus,
  Edit,
  Trash2,
  AlertTriangle,
  Package,
  Layers,
  RefreshCw,
  MoreHorizontal,
  Star,
  Award,
  Sparkles,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  GripVertical,
  Save,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { formatOrderCurrency } from "@/lib/order-status";
import {
  Badge,
  Button,
  Card,
  DropdownMenu,
  FilterSelect,
  Modal,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
} from "@/components/ui";
import { ConfirmDialog, EmptyState, ErrorState } from "@/components/feedback";
import { SearchInput } from "@/components/forms";
import ProductForm from "@/components/admin/products/ProductForm";
import {
  getProductStockStatus,
  LOW_STOCK_THRESHOLD,
} from "@/utils/product-inventory";
import {
  PRODUCT_DISPLAY_LIMIT_OPTIONS,
  DEFAULT_PRODUCT_DISPLAY_LIMIT,
} from "@/constants/merchandising";

const EditProductClient = dynamic(
  () => import("./edit/[id]/EditProductClient"),
  {
    loading: () => (
      <Modal
        isOpen
        hideCloseButton
        title="Loading product editor"
        size="xl"
        className="!max-w-5xl"
      >
        <div className="space-y-4">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </Modal>
    ),
  },
);

function getVariantStockDropdownItems(variants) {
  return [
    {
      type: "header",
      content: (
        <p className="text-xs font-semibold text-[#292D22]">
          Variant inventory
        </p>
      ),
    },
    ...variants.map((variant) => {
      const status = getProductStockStatus(variant.stock);
      return {
        type: "content",
        className: "px-3.5 py-2 border-b border-[#F7F5EC] last:border-0",
        content: (
          <div
            key={variant._id || variant.sku || `${variant.color}-${variant.size}`}
            className="flex items-center justify-between gap-3 text-xs"
          >
            <div className="min-w-0">
              <p className="font-medium text-[#292D22]">
                {variant.color || "Standard"} / {variant.size || "Standard"}
              </p>
              {variant.sku && (
                <p className="truncate font-mono text-[10px] text-[#77796D]">
                  {variant.sku}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="font-semibold text-[#292D22]">
                {variant.stock} available
              </p>
              <p
                className={
                  status === "out-of-stock"
                    ? "text-red-600"
                    : status === "low-stock"
                      ? "text-amber-700"
                      : "text-emerald-700"
                }
              >
                {status === "out-of-stock"
                  ? "Out of Stock"
                  : status === "low-stock"
                    ? "Low Stock"
                    : "In Stock"}
              </p>
            </div>
          </div>
        ),
      };
    }),
  ];
}

const PRODUCT_STATUS_BADGE = {
  active: { label: "Active", variant: "success" },
  draft: { label: "Draft", variant: "neutral" },
  archived: { label: "Archived", variant: "warning" },
};
const PRODUCT_STATUS_OPTIONS = [
  {
    value: "active",
    label: "Active",
    description: "Visible on the storefront",
    indicatorClassName: "bg-emerald-500",
    triggerClassName:
      "!border-emerald-200 !bg-emerald-50 !text-emerald-800 hover:!border-emerald-300",
  },
  {
    value: "draft",
    label: "Draft",
    description: "Hidden from shoppers until published",
    indicatorClassName: "bg-stone-400",
    triggerClassName:
      "!border-stone-200 !bg-stone-50 !text-stone-700 hover:!border-stone-300",
  },
  {
    value: "archived",
    label: "Archived",
    description: "Removed from the storefront",
    indicatorClassName: "bg-amber-500",
    triggerClassName:
      "!border-amber-200 !bg-amber-50 !text-amber-800 hover:!border-amber-300",
  },
];
const ALL_CATEGORY_FILTER_OPTION = { value: "All", label: "All Categories" };
const PRODUCT_SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "stock-asc", label: "Stock: low to high" },
  { value: "stock-desc", label: "Stock: high to low" },
  { value: "rating", label: "Highest rated" },
];

export default function AdminProductsClient() {
  const {
    isAuthenticated,
    isLoading: authLoading,
    authFetch,
    isAdmin,
    hasPermission,
  } = useAuth();
  const { showToast } = useCart();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [counts, setCounts] = useState({
    total: 0,
    active: 0,
    draft: 0,
    archived: 0,
    lowStock: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });

  // Filters & Debounced Search
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  // Category filter options are loaded from the Category collection so newly
  // created categories appear automatically (no hardcoded list).
  const [categoryFilterOptions, setCategoryFilterOptions] = useState([
    ALL_CATEGORY_FILTER_OPTION,
  ]);
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  // Inline Mutation & Deletion Modal State
  const [updatingProductId, setUpdatingProductId] = useState(null);
  const [productToDelete, setProductToDelete] = useState(null);
  const [editingProductId, setEditingProductId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [hasUnsavedCreateChanges, setHasUnsavedCreateChanges] = useState(false);
  const [showDiscardCreateDialog, setShowDiscardCreateDialog] = useState(false);
  const requestSeqRef = useRef(0);
  const requestControllerRef = useRef(null);
  const countsLoadedRef = useRef(false);

  // Merchandising: storefront display limit (persisted globally in settings)
  const [displayLimit, setDisplayLimit] = useState(DEFAULT_PRODUCT_DISPLAY_LIMIT);
  const [displayLimitLoading, setDisplayLimitLoading] = useState(false);
  const [isSavingDisplayLimit, setIsSavingDisplayLimit] = useState(false);

  // Merchandising: global product ordering (drag-and-drop arrange mode)
  const [isArrangeMode, setIsArrangeMode] = useState(false);
  const [isLoadingArrange, setIsLoadingArrange] = useState(false);
  const [orderedProducts, setOrderedProducts] = useState([]);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  // Load active categories from MongoDB for the filter dropdown.
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    authFetch("/api/categories")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.success && Array.isArray(data.categories)) {
          setCategoryFilterOptions([
            ALL_CATEGORY_FILTER_OPTION,
            ...data.categories
              .filter((item) => item?.isActive !== false && item?.name)
              .map((item) => ({ value: item.name, label: item.name })),
          ]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authFetch, isAuthenticated]);

  // Keep the currently selected category visible even if it is no longer active.
  const categorySelectOptions = useMemo(() => {
    if (
      selectedCategory === "All" ||
      categoryFilterOptions.some((option) => option.value === selectedCategory)
    ) {
      return categoryFilterOptions;
    }
    return [
      ...categoryFilterOptions,
      { value: selectedCategory, label: selectedCategory },
    ];
  }, [categoryFilterOptions, selectedCategory]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = searchInput.trim();
      if (nextSearch === debouncedSearch) return;
      requestSeqRef.current += 1;
      setDebouncedSearch(nextSearch);
      setPagination((prev) =>
        prev.page === 1 ? prev : { ...prev, page: 1 },
      );
    }, 350);
    return () => clearTimeout(timer);
  }, [debouncedSearch, searchInput]);

  const fetchProducts = useCallback(async (options = {}) => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const seq = ++requestSeqRef.current;
    const silent = options?.silent === true;
    const includeCounts = options?.includeCounts ?? !countsLoadedRef.current;
    try {
      if (!silent) setLoading(true);
      setFetchError("");

      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
        sort: sortBy,
        includeCounts: String(includeCounts),
      });

      if (debouncedSearch) params.append("search", debouncedSearch);
      if (selectedCategory !== "All") params.append("category", selectedCategory);
      if (selectedStatus === "low-stock") {
        params.append("lowStock", "true");
      } else if (selectedStatus !== "all") {
        params.append("status", selectedStatus);
      }

      const res = await authFetch(`/api/products?${params.toString()}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (seq !== requestSeqRef.current) return;

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load products");
      }

      setProducts(data.products || []);
      if (data.pagination) {
        const nextTotalPages = Math.max(1, data.pagination.totalPages ?? 1);
        setPagination({
          ...data.pagination,
          totalPages: nextTotalPages,
          page: Math.min(data.pagination.page ?? 1, nextTotalPages),
        });
      }
      if (data.counts) {
        setCounts(data.counts);
        countsLoadedRef.current = true;
      }
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      console.error("Error fetching admin products:", err);
      setFetchError(err.message || "Could not load products");
      if (!silent) {
        showToast(err.message || "Could not load products", "error", "Error");
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    authFetch,
    debouncedSearch,
    pagination.limit,
    pagination.page,
    selectedCategory,
    selectedStatus,
    showToast,
    sortBy,
  ]);

  const handleSearchChange = (value) => {
    setSearchInput(value);
  };

  const handleSearchClear = () => {
    if (debouncedSearch || pagination.page !== 1) {
      requestSeqRef.current += 1;
    }
    setSearchInput("");
    setDebouncedSearch("");
    setPagination((prev) =>
      prev.page === 1 ? prev : { ...prev, page: 1 },
    );
  };

  useEffect(() => {
    if (
      !authLoading &&
      isAuthenticated &&
      isAdmin &&
      hasPermission("products.view")
    ) {
      fetchProducts();
    }
    return () => {
      requestSeqRef.current += 1;
      requestControllerRef.current?.abort();
    };
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, fetchProducts]);

  useEffect(() => {
    if (
      authLoading ||
      !isAuthenticated ||
      !isAdmin ||
      !hasPermission("products.view")
    ) {
      return;
    }

    const refreshVisibleProducts = () => {
      if (document.visibilityState === "visible") {
        void fetchProducts({ silent: true, includeCounts: true });
      }
    };
    const interval = setInterval(refreshVisibleProducts, 15000);
    document.addEventListener("visibilitychange", refreshVisibleProducts);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshVisibleProducts);
    };
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, fetchProducts]);

  const handleQuickPatch = async (product, changes, successMessage) => {
    const productId = product._id || product.id;
    if (updatingProductId === productId) return;

    try {
      setUpdatingProductId(productId);
      const res = await authFetch(`/api/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not update product");
      }

      showToast(successMessage, "success", "Updated");
      await fetchProducts({ includeCounts: true });
    } catch (err) {
      showToast(err.message || "Could not update product", "error", "Error");
    } finally {
      setUpdatingProductId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!productToDelete || isDeleting) return;
    try {
      setIsDeleting(true);
      const res = await authFetch(
        `/api/products/${productToDelete._id || productToDelete.id}`,
        { method: "DELETE" }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete product");
      }

      showToast(`Product "${productToDelete.name}" deleted`, "success", "Deleted");
      setProductToDelete(null);
      await fetchProducts({ includeCounts: true });
    } catch (err) {
      showToast(err.message || "Failed to delete product", "error", "Error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleProductSaved = (updatedProduct) => {
    const updatedProductId = updatedProduct._id || updatedProduct.id;
    setProducts((current) =>
      current.map((product) =>
        (product._id || product.id) === updatedProductId
          ? updatedProduct
          : product,
      ),
    );
    void fetchProducts({ includeCounts: true });
  };

  const handleRequestCreateClose = () => {
    if (isCreatingProduct) return;
    if (hasUnsavedCreateChanges) {
      setShowDiscardCreateDialog(true);
      return;
    }
    setIsCreateModalOpen(false);
  };

  const handleDiscardCreate = () => {
    setShowDiscardCreateDialog(false);
    setHasUnsavedCreateChanges(false);
    setIsCreateModalOpen(false);
  };

  const handleCreateProduct = async (productData) => {
    if (isCreatingProduct) return;
    try {
      setIsCreatingProduct(true);
      const res = await authFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create product");
      }

      showToast(
        `Product "${data.product.name}" created successfully!`,
        "success",
        data.product.status === "draft"
          ? "Draft Saved"
          : data.product.status === "archived"
            ? "Product Archived"
            : "Product Created",
      );
      setHasUnsavedCreateChanges(false);
      setIsCreateModalOpen(false);
      await fetchProducts({ includeCounts: true });
    } catch (err) {
      console.error("Create product failed:", err);
      showToast(err.message || "An error occurred", "error", "Submission Failed");
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const fetchDisplayLimit = useCallback(async () => {
    try {
      setDisplayLimitLoading(true);
      const res = await authFetch("/api/products/merchandising");
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load display limit");
      }
      const value = data.settings?.productDisplayLimit;
      setDisplayLimit(
        value === undefined || value === null
          ? DEFAULT_PRODUCT_DISPLAY_LIMIT
          : String(value),
      );
    } catch (err) {
      console.error("Error fetching merchandising settings:", err);
    } finally {
      setDisplayLimitLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    if (
      !authLoading &&
      isAuthenticated &&
      isAdmin &&
      hasPermission("products.view")
    ) {
      void fetchDisplayLimit();
    }
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, fetchDisplayLimit]);

  const handleDisplayLimitChange = async (value) => {
    if (isSavingDisplayLimit || value === displayLimit) return;
    if (!hasPermission("products.edit")) {
      showToast(
        "You do not have permission to change merchandising settings",
        "error",
        "Not Allowed",
      );
      return;
    }

    const previous = displayLimit;
    setDisplayLimit(value);
    try {
      setIsSavingDisplayLimit(true);
      const res = await authFetch("/api/products/merchandising", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productDisplayLimit: value }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not update display limit");
      }
      const saved = data.settings?.productDisplayLimit;
      setDisplayLimit(
        saved === undefined || saved === null ? DEFAULT_PRODUCT_DISPLAY_LIMIT : String(saved),
      );
      const label =
        PRODUCT_DISPLAY_LIMIT_OPTIONS.find((option) => option.value === value)
          ?.label || value;
      showToast(`Storefront now shows: ${label}`, "success", "Display Limit Updated");
    } catch (err) {
      setDisplayLimit(previous);
      showToast(err.message || "Could not update display limit", "error", "Error");
    } finally {
      setIsSavingDisplayLimit(false);
    }
  };

  // Load every product (paged) sorted by the saved merchandising order so the
  // admin can rearrange the full catalog, not just the current page.
  const loadProductsForArrange = useCallback(async () => {
    const pageSize = 100;
    let page = 1;
    let totalPages = 1;
    const collected = [];

    do {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        sort: "newest",
        includeCounts: "false",
      });
      const res = await authFetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load products");
      }
      collected.push(...(data.products || []));
      totalPages = Math.max(1, data.pagination?.totalPages ?? 1);
      page += 1;
    } while (page <= totalPages);

    return collected.sort((a, b) => {
      const aOrder = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
      const bOrder = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return (
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    });
  }, [authFetch]);

  const handleEnterArrangeMode = async () => {
    if (isLoadingArrange) return;
    try {
      setIsLoadingArrange(true);
      const ordered = await loadProductsForArrange();
      setOrderedProducts(ordered);
      setDraggedIndex(null);
      setIsArrangeMode(true);
    } catch (err) {
      showToast(err.message || "Could not load products to arrange", "error", "Error");
    } finally {
      setIsLoadingArrange(false);
    }
  };

  const handleExitArrangeMode = () => {
    setIsArrangeMode(false);
    setDraggedIndex(null);
    setOrderedProducts([]);
  };

  const moveOrderedProduct = (index, direction) => {
    setOrderedProducts((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleOrderDragStart = (index) => {
    setDraggedIndex(index);
  };

  const handleOrderDragOver = (event, index) => {
    event.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    setOrderedProducts((prev) => {
      const next = [...prev];
      const [moved] = next.splice(draggedIndex, 1);
      next.splice(index, 0, moved);
      return next;
    });
    setDraggedIndex(index);
  };

  const handleOrderDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleSaveOrder = async () => {
    if (isSavingOrder || !hasPermission("products.edit")) return;
    try {
      setIsSavingOrder(true);
      const orderedIds = orderedProducts.map((product) => product._id || product.id);
      const res = await authFetch("/api/products/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not save product order");
      }
      showToast("Storefront product order saved", "success", "Order Updated");
      setIsArrangeMode(false);
      setDraggedIndex(null);
      setOrderedProducts([]);
      await fetchProducts({ includeCounts: true });
    } catch (err) {
      showToast(err.message || "Could not save product order", "error", "Error");
    } finally {
      setIsSavingOrder(false);
    }
  };

  const canEdit = hasPermission("products.edit");
  const canCreate = hasPermission("products.create");
  const canDelete = hasPermission("products.delete");

  const statusTabs = [
    { id: "all", label: "All Items", count: counts.total },
    { id: "active", label: "Active", count: counts.active },
    { id: "draft", label: "Drafts", count: counts.draft },
    {
      id: "low-stock",
      label: `Low Stock (≤${LOW_STOCK_THRESHOLD})`,
      count: counts.lowStock,
    },
    { id: "archived", label: "Archived", count: counts.archived },
  ];

  const hasFilters =
    Boolean(searchInput.trim()) ||
    selectedCategory !== "All" ||
    selectedStatus !== "all";

  const resetFilters = () => {
    if (
      debouncedSearch ||
      selectedCategory !== "All" ||
      selectedStatus !== "all" ||
      sortBy !== "newest" ||
      pagination.page !== 1
    ) {
      requestSeqRef.current += 1;
    }
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedCategory("All");
    setSelectedStatus("all");
    setSortBy("newest");
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const buildRowActions = (product) => {
    const productId = product._id || product.id;
    const isBusy = updatingProductId === productId;
    const items = [];

    if (canEdit) {
      items.push({
        label: "Edit Full Details",
        icon: <Edit className="w-3.5 h-3.5" />,
        onClick: () => setEditingProductId(productId),
      });
      items.push({
        label: product.isFeatured ? "Remove Featured" : "Mark as Featured",
        selected: product.isFeatured,
        disabled: isBusy,
        icon: <Star className="w-3.5 h-3.5" />,
        onClick: () =>
          handleQuickPatch(
            product,
            { isFeatured: !product.isFeatured },
            product.isFeatured
              ? `"${product.name}" removed from Featured`
              : `"${product.name}" marked as Featured`
          ),
      });
      items.push({
        label: product.isNewArrival ? "Unmark New Arrival" : "Mark New Arrival",
        selected: product.isNewArrival,
        disabled: isBusy,
        icon: <Sparkles className="w-3.5 h-3.5" />,
        onClick: () =>
          handleQuickPatch(
            product,
            { isNewArrival: !product.isNewArrival },
            product.isNewArrival
              ? `"${product.name}" unmarked as New Arrival`
              : `"${product.name}" marked as New Arrival`
          ),
      });
      items.push({
        label: product.isBestSeller ? "Remove Best Seller" : "Mark as Best Seller",
        selected: product.isBestSeller,
        disabled: isBusy,
        icon: <Award className="w-3.5 h-3.5" />,
        onClick: () =>
          handleQuickPatch(
            product,
            { isBestSeller: !product.isBestSeller },
            product.isBestSeller
              ? `"${product.name}" removed from Best Sellers`
              : `"${product.name}" marked as Best Seller`
          ),
      });
    }

    if (canDelete) {
      if (items.length > 0) items.push({ type: "divider" });
      items.push({
        label: "Delete Product",
        variant: "danger",
        icon: <Trash2 className="w-3.5 h-3.5" />,
        onClick: () => setProductToDelete(product),
      });
    }

    return items;
  };

  if (!authLoading && (!isAuthenticated || !isAdmin || !hasPermission("products.view"))) {
    return (
      <ErrorState
        variant="warning"
        title="Administrator Privileges Required"
        description="You need product viewing permission to manage the catalog and inventory."
        action={
          <Button href="/admin/login" size="sm">
            Sign In to Admin Portal
          </Button>
        }
      />
    );
  }

  const metricCards = [
    {
      label: "Total Catalog",
      value: counts.total,
      icon: Package,
      valueClass: "text-[#292D22]",
      iconClass: "text-[#606B45]",
    },
    {
      label: "Active on Store",
      value: counts.active,
      dotClass: "bg-emerald-500",
      valueClass: "text-emerald-700",
    },
    {
      label: "Low Stock Alerts",
      value: counts.lowStock,
      icon: AlertTriangle,
      valueClass: "text-amber-700",
      iconClass: "text-amber-600",
    },
    {
      label: "Drafts & Archived",
      value: (counts.draft || 0) + (counts.archived || 0),
      icon: Layers,
      valueClass: "text-[#77796D]",
      iconClass: "text-[#77796D]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[#77796D]">
          Manage catalog listings, stock, pricing and merchandising flags.
        </p>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isArrangeMode ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExitArrangeMode}
                disabled={isSavingOrder}
                leftIcon={<X className="w-3.5 h-3.5" />}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveOrder}
                loading={isSavingOrder}
                disabled={orderedProducts.length === 0}
                leftIcon={<Save className="w-3.5 h-3.5" />}
              >
                Save Order
              </Button>
            </>
          ) : (
            <>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleEnterArrangeMode}
                  disabled={loading}
                  loading={isLoadingArrange}
                  leftIcon={<ArrowUpDown className="w-3.5 h-3.5" />}
                >
                  Arrange Order
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchProducts({ includeCounts: true })}
                disabled={loading}
                leftIcon={
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#606B45]" : ""}`}
                  />
                }
              >
                Refresh
              </Button>
              {canCreate && (
                <Button
                  type="button"
                  onClick={() => setIsCreateModalOpen(true)}
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  Add Product
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {metricCards.map(({ label, value, icon: Icon, dotClass, valueClass, iconClass }) => (
          <Card key={label} padding="sm">
            <div className="flex items-center justify-between text-[#77796D] text-xs mb-1">
              <span>{label}</span>
              {dotClass ? (
                <span className={`w-2 h-2 rounded-full ${dotClass}`} />
              ) : (
                <Icon className={`w-4 h-4 ${iconClass}`} />
              )}
            </div>
            <p className={`text-xl sm:text-2xl font-bold font-heading ${valueClass}`}>
              {value}
            </p>
          </Card>
        ))}
      </div>

      {/* Arrange Order (drag-and-drop) or Catalog Table */}
      {isArrangeMode ? (
        <Card padding="none" className="overflow-hidden">
          <div className="px-4 pt-3.5 pb-3 border-b border-[#EAE6D8] bg-[#F7F5EC]/35">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292D22]">
                  <ArrowUpDown className="w-4 h-4 text-[#606B45]" />
                  Arrange Storefront Order
                </h3>
                <p className="mt-1 text-xs text-[#77796D]">
                  Drag rows or use the arrows to set the order customers see. Item 1 appears
                  first. Out-of-stock products keep their saved position.
                </p>
              </div>
              <Badge variant="subtle" size="xs">
                {orderedProducts.length} product
                {orderedProducts.length === 1 ? "" : "s"}
              </Badge>
            </div>
          </div>

          {orderedProducts.length === 0 ? (
            <EmptyState
              bordered={false}
              icon={<Package className="w-6 h-6" />}
              title="No products to arrange"
              description="Add products first, then come back to arrange the storefront order."
            />
          ) : (
            <ul className="divide-y divide-[#EAE6D8]">
              {orderedProducts.map((product, index) => {
                const imgSrc = product.image || product.images?.[0];
                const isOutOfStock = (product.stock ?? 0) <= 0;
                return (
                  <li
                    key={product._id || product.id}
                    draggable
                    onDragStart={() => handleOrderDragStart(index)}
                    onDragOver={(event) => handleOrderDragOver(event, index)}
                    onDrop={(event) => event.preventDefault()}
                    onDragEnd={handleOrderDragEnd}
                    className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${
                      draggedIndex === index
                        ? "bg-[#F7F5EC]"
                        : "bg-white hover:bg-[#F7F5EC]/60"
                    }`}
                  >
                    <GripVertical
                      className="w-4 h-4 shrink-0 text-[#B8B4A4] cursor-grab"
                      aria-hidden="true"
                    />
                    <span className="w-6 shrink-0 text-center text-xs font-semibold text-[#77796D]">
                      {index + 1}
                    </span>
                    <div className="relative w-9 h-11 rounded-lg overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                      {imgSrc ? (
                        <Image
                          src={imgSrc}
                          alt={product.name}
                          fill
                          sizes="36px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                          <Package className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-semibold text-[#292D22]">
                        {product.name}
                      </p>
                      <p className="truncate text-[11px] text-[#77796D]">
                        {product.category}
                        {product.SKU ? ` · ${product.SKU}` : ""}
                      </p>
                    </div>
                    <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                      {isOutOfStock && (
                        <Badge variant="danger" size="xs" dot>
                          Out of Stock
                        </Badge>
                      )}
                      {product.status !== "active" && (
                        <Badge variant="neutral" size="xs">
                          {PRODUCT_STATUS_BADGE[product.status]?.label || product.status}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => moveOrderedProduct(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${product.name} up`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => moveOrderedProduct(index, 1)}
                        disabled={index === orderedProducts.length - 1}
                        aria-label={`Move ${product.name} down`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#EAE6D8] px-4 py-3">
            <p className="text-[11px] text-[#77796D]">
              Changes are saved only when you click “Save Order”.
            </p>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExitArrangeMode}
                disabled={isSavingOrder}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveOrder}
                loading={isSavingOrder}
                disabled={orderedProducts.length === 0}
                leftIcon={<Save className="w-3.5 h-3.5" />}
              >
                Save Order
              </Button>
            </div>
          </div>
        </Card>
      ) : (
      <Card padding="none" className="overflow-hidden">
        <div className="px-4 pt-3.5 pb-3 border-b border-[#EAE6D8] bg-[#F7F5EC]/35">
          <Tabs
            items={statusTabs}
            value={selectedStatus}
            variant="admin"
            onChange={(tabId) => {
              setSelectedStatus(tabId);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          />
        </div>

        <div className="p-4 border-b border-[#EAE6D8] flex flex-col md:flex-row gap-3">
          <SearchInput
            size="sm"
            wrapperClassName="flex-1"
            placeholder="Search products by name, description, brand, or SKU..."
            value={searchInput}
            loading={
              Boolean(searchInput.trim()) &&
              (loading || searchInput.trim() !== debouncedSearch)
            }
            onChange={(e) => handleSearchChange(e.target.value)}
            onClear={handleSearchClear}
          />

          <FilterSelect
            id="product-category-filter"
            ariaLabel="Filter by category"
            value={selectedCategory}
            options={categorySelectOptions}
            minMenuWidth={210}
            className="md:!w-44"
            onValueChange={(value) => {
              setSelectedCategory(value);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          />

          <FilterSelect
            id="product-sort-filter"
            ariaLabel="Sort products"
            value={sortBy}
            options={PRODUCT_SORT_OPTIONS}
            minMenuWidth={210}
            className="md:!w-44"
            onValueChange={(value) => {
              setSortBy(value);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          />

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline whitespace-nowrap text-[11px] font-medium text-[#77796D]">
              Storefront shows
            </span>
            <FilterSelect
              id="product-display-limit"
              ariaLabel="Storefront product display limit"
              value={displayLimit}
              options={PRODUCT_DISPLAY_LIMIT_OPTIONS}
              minMenuWidth={180}
              loading={displayLimitLoading || isSavingDisplayLimit}
              disabled={!canEdit}
              className="flex-1 md:!w-40"
              onValueChange={handleDisplayLimitChange}
            />
          </div>
        </div>

        {loading && products.length === 0 ? (
          <div className="p-5 space-y-3">
            {[...Array(5)].map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : fetchError && products.length === 0 ? (
          <div className="p-8">
            <ErrorState
              centered={false}
              title="Could not load products"
              description={fetchError}
              action={
                <Button
                  size="sm"
                  onClick={() => fetchProducts({ includeCounts: true })}
                >
                  Retry
                </Button>
              }
            />
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            bordered={false}
            icon={<Package className="w-6 h-6" />}
            title="No products found"
            description={
              hasFilters
                ? "Try resetting your search or filter options."
                : "Get started by adding your first product to Mayur Poshak."
            }
            action={
              hasFilters ? (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Reset Filters
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div
              className={`hidden md:block transition-opacity duration-150 ${
                loading ? "opacity-60 pointer-events-none" : ""
              }`}
            >
              <Table>
                <TableHeader>
                  <TableRow interactive={false}>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Inventory</TableHead>
                    <TableHead>Status</TableHead>
                    {(canEdit || canDelete) && (
                      <TableHead className="text-right">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((product) => {
                    const productId = product._id || product.id;
                    const inventoryStatus = getProductStockStatus(product.stock);
                    const imgSrc = product.image || product.images?.[0];
                    const statusBadge =
                      PRODUCT_STATUS_BADGE[product.status] ||
                      PRODUCT_STATUS_BADGE.draft;
                    const isBusy = updatingProductId === productId;

                    return (
                      <TableRow key={productId}>
                        <TableCell className="min-w-[240px]">
                          <div className="flex items-center gap-3">
                            <div className="relative w-11 aspect-[4/5] rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                              {imgSrc ? (
                                <Image
                                  src={imgSrc}
                                  alt={product.name}
                                  fill
                                  sizes="44px"
                                  className="object-cover"
                                  unoptimized
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {canEdit ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingProductId(productId)
                                    }
                                    className="max-w-[200px] truncate text-left font-semibold text-[#292D22] hover:text-[#606B45]"
                                  >
                                    {product.name}
                                  </button>
                                ) : (
                                  <span className="font-semibold text-[#292D22] truncate max-w-[200px]">
                                    {product.name}
                                  </span>
                                )}
                                {product.isFeatured && (
                                  <Badge variant="warning" size="xs">
                                    Featured
                                  </Badge>
                                )}
                                {product.isBestSeller && (
                                  <Badge variant="primary" size="xs">
                                    Best Seller
                                  </Badge>
                                )}
                                {product.isNewArrival && (
                                  <Badge variant="dark" size="xs">
                                    New
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-[#77796D] truncate mt-0.5">
                                SKU:{" "}
                                <span className="font-mono">
                                  {product.SKU || "N/A"}
                                </span>{" "}
                                · {product.brand || "Mayur Poshak"}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <Badge variant="subtle" size="xs">
                            {product.category}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <span className="font-semibold text-[#292D22] font-heading">
                            {formatOrderCurrency(product.price, "usd")}
                          </span>
                          {product.originalPrice && (
                            <span className="text-[10px] text-[#77796D] line-through block">
                              {formatOrderCurrency(product.originalPrice, "usd")}
                            </span>
                          )}
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant={
                              inventoryStatus === "out-of-stock"
                                ? "danger"
                                : inventoryStatus === "low-stock"
                                ? "warning"
                                : "success"
                            }
                            size="xs"
                            dot
                          >
                            {product.stock} available ·{" "}
                            {inventoryStatus === "out-of-stock"
                              ? "Out of Stock"
                              : inventoryStatus === "low-stock"
                                ? "Low Stock"
                                : "In Stock"}
                          </Badge>
                          {product.variants?.length > 0 && (
                            <div className="mt-1">
                              <DropdownMenu
                                align="left"
                                menuClassName="w-72"
                                items={getVariantStockDropdownItems(
                                  product.variants,
                                )}
                                trigger={
                                  <button
                                    type="button"
                                    aria-label={`View variant stock for ${product.name}`}
                                    className="inline-flex items-center gap-1 text-[10px] font-medium text-[#606B45] hover:text-[#414B30]"
                                  >
                                    {product.variants.length} variant
                                    {product.variants.length === 1 ? "" : "s"}
                                    <ChevronDown className="h-3 w-3" />
                                  </button>
                                }
                              />
                            </div>
                          )}
                        </TableCell>

                        <TableCell>
                          {canEdit ? (
                            <FilterSelect
                              id={`desktop-product-status-${productId}`}
                              loading={isBusy}
                              value={product.status}
                              ariaLabel={`Status for ${product.name}`}
                              options={PRODUCT_STATUS_OPTIONS}
                              minMenuWidth={220}
                              className="!h-8 !w-28 !rounded-lg !px-2.5 !text-[11px]"
                              onValueChange={(value) =>
                                handleQuickPatch(
                                  product,
                                  { status: value },
                                  `"${product.name}" set to ${value}`
                                )
                              }
                            />
                          ) : (
                            <Badge variant={statusBadge.variant} size="xs">
                              {statusBadge.label}
                            </Badge>
                          )}
                        </TableCell>

                        {(canEdit || canDelete) && (
                          <TableCell className="text-right">
                            <DropdownMenu
                              items={buildRowActions(product)}
                              trigger={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Actions for ${product.name}`}
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              }
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div
              className={`md:hidden divide-y divide-[#EAE6D8] transition-opacity duration-150 ${
                loading ? "opacity-60 pointer-events-none" : ""
              }`}
            >
              {products.map((product) => {
                const productId = product._id || product.id;
                const inventoryStatus = getProductStockStatus(product.stock);
                const imgSrc = product.image || product.images?.[0];
                const isBusy = updatingProductId === productId;
                const statusBadge =
                  PRODUCT_STATUS_BADGE[product.status] ||
                  PRODUCT_STATUS_BADGE.draft;

                return (
                  <div key={productId} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="relative w-12 h-14 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                        {imgSrc ? (
                          <Image
                            src={imgSrc}
                            alt={product.name}
                            fill
                            sizes="48px"
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                            <Package className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#292D22] truncate">
                              {product.name}
                            </p>
                            <p className="text-[11px] text-[#77796D]">
                              {product.category} ·{" "}
                              {formatOrderCurrency(product.price, "usd")}
                            </p>
                            <p className="text-[10px] text-[#77796D]">
                              Master SKU: {product.SKU || "N/A"}
                            </p>
                          </div>
                          {(canEdit || canDelete) && (
                            <DropdownMenu
                              items={buildRowActions(product)}
                              trigger={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Actions for ${product.name}`}
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </Button>
                              }
                            />
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <Badge
                            variant={
                              inventoryStatus === "out-of-stock"
                                ? "danger"
                                : inventoryStatus === "low-stock"
                                ? "warning"
                                : "success"
                            }
                            size="xs"
                            dot
                          >
                            {product.stock} available ·{" "}
                            {inventoryStatus === "out-of-stock"
                              ? "Out of Stock"
                              : inventoryStatus === "low-stock"
                                ? "Low Stock"
                                : "In Stock"}
                          </Badge>
                          {product.variants?.length > 0 && (
                            <DropdownMenu
                              align="left"
                              menuClassName="w-72"
                              items={getVariantStockDropdownItems(
                                product.variants,
                              )}
                              trigger={
                                <button
                                  type="button"
                                  aria-label={`View variant stock for ${product.name}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-medium text-[#606B45] hover:text-[#414B30]"
                                >
                                  {product.variants.length} variant
                                  {product.variants.length === 1 ? "" : "s"}
                                  <ChevronDown className="h-3 w-3" />
                                </button>
                              }
                            />
                          )}
                          {product.isFeatured && (
                            <Badge variant="warning" size="xs">
                              Featured
                            </Badge>
                          )}
                          {product.isBestSeller && (
                            <Badge variant="primary" size="xs">
                              Best Seller
                            </Badge>
                          )}
                          {product.isNewArrival && (
                            <Badge variant="dark" size="xs">
                              New
                            </Badge>
                          )}
                          {canEdit ? (
                            <FilterSelect
                              id={`mobile-product-status-${productId}`}
                              loading={isBusy}
                              value={product.status}
                              ariaLabel={`Status for ${product.name}`}
                              options={PRODUCT_STATUS_OPTIONS}
                              minMenuWidth={220}
                              className="!h-8 !w-28 !rounded-lg !px-2.5 !text-[11px]"
                              onValueChange={(value) =>
                                handleQuickPatch(
                                  product,
                                  { status: value },
                                  `"${product.name}" set to ${value}`
                                )
                              }
                            />
                          ) : (
                            <Badge variant={statusBadge.variant} size="xs">
                              {statusBadge.label}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              pageSize={pagination.limit}
              itemLabel="products"
              disabled={loading}
              onPageChange={(nextPage) =>
                setPagination((prev) => ({ ...prev, page: nextPage }))
              }
            />
          </>
        )}
      </Card>
      )}

      {editingProductId && (
        <EditProductClient
          key={editingProductId}
          productId={editingProductId}
          isModal
          onClose={() => setEditingProductId(null)}
          onSaved={handleProductSaved}
        />
      )}

      {isCreateModalOpen && (
        <>
          <Modal
            isOpen
            onClose={handleRequestCreateClose}
            title="Add Product"
            description="Create a product listing with pricing, images, and inventory."
            size="xl"
            className="!max-w-5xl"
            bodyClassName="p-3 sm:p-5"
          >
            <ProductForm
              onSubmit={handleCreateProduct}
              onCancel={handleRequestCreateClose}
              onDirtyChange={setHasUnsavedCreateChanges}
              isSubmitting={isCreatingProduct}
            />
          </Modal>
          <ConfirmDialog
            isOpen={showDiscardCreateDialog}
            onClose={() => setShowDiscardCreateDialog(false)}
            onConfirm={handleDiscardCreate}
            title="Discard unsaved product?"
            description="Your product changes will be lost if you close this window."
            confirmLabel="Discard changes"
            cancelLabel="Keep editing"
            variant="warning"
          />
        </>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(productToDelete) && canDelete}
        onClose={() => setProductToDelete(null)}
        onConfirm={handleDeleteConfirm}
        isLoading={isDeleting}
        variant="danger"
        icon={<Trash2 className="w-6 h-6" />}
        title="Permanently Delete Product?"
        description={
          productToDelete
            ? `Are you sure you want to delete "${productToDelete.name}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Forever"
        cancelLabel="Cancel"
      />
    </div>
  );
}
