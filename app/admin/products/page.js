"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Filter,
  Edit,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  Package,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import AdminNav from "@/components/admin/AdminNav";

export default function AdminProductsPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, authFetch, isAdmin } = useAuth();
  const { showToast } = useCart();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ total: 0, active: 0, draft: 0, archived: 0, lowStock: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  // Filters & Search
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  // Deletion Modal State
  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
        sort: sortBy,
      });

      if (search.trim()) params.append("search", search.trim());
      if (selectedCategory !== "All") params.append("category", selectedCategory);
      if (selectedStatus === "low-stock") {
        params.append("lowStock", "true");
      } else if (selectedStatus !== "all") {
        params.append("status", selectedStatus);
      }

      const res = await authFetch(`/api/products?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to load products");
      }

      const data = await res.json();
      if (data.success) {
        setProducts(data.products || []);
        if (data.pagination) setPagination(data.pagination);
        if (data.counts) setCounts(data.counts);
      }
    } catch (err) {
      console.error("Error fetching admin products:", err);
      showToast(err.message || "Could not load products", "error", "Error");
    } finally {
      setLoading(false);
    }
  }, [authFetch, pagination.page, pagination.limit, sortBy, search, selectedCategory, selectedStatus, showToast]);

  useEffect(() => {
    if (!authLoading && isAuthenticated && isAdmin) {
      fetchProducts();
    }
  }, [authLoading, isAuthenticated, isAdmin, fetchProducts]);

  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    try {
      setIsDeleting(true);
      const res = await authFetch(`/api/products/${productToDelete._id || productToDelete.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete product");
      }

      showToast(`Product "${productToDelete.name}" deleted`, "success", "Deleted");
      setProductToDelete(null);
      fetchProducts();
    } catch (err) {
      showToast(err.message || "Failed to delete product", "error", "Error");
    } finally {
      setIsDeleting(false);
    }
  };

  // Auth Protection Guard
  if (authLoading) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC]">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#606B45] animate-spin mx-auto" />
          <p className="text-xs text-[#77796D]">Verifying administrative access...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC] px-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#EAE6D8] p-8 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-semibold text-[#292D22] font-heading mb-2">
            Administrator Privileges Required
          </h2>
          <p className="text-xs text-[#77796D] mb-6">
            You must be signed in with an authorized Mayur Poshak administrator account to manage product catalog and inventory.
          </p>
          <div className="flex gap-2 justify-center">
            <Link href="/admin/login" className="mp-btn-primary px-6 py-2.5 text-xs">
              Sign In to Admin Portal
            </Link>
            <Link href="/" className="mp-btn-outline px-6 py-2.5 text-xs">
              Back to Store
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5EC] pb-12">
      <AdminNav />
      <div className="max-w-7xl mx-auto space-y-6 pt-6 px-4 sm:px-6 lg:px-8">
        {/* Top Header & Breadcrumb */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#77796D] mb-1">
              <Link href="/" className="hover:text-[#292D22]">Storefront</Link>
              <span>/</span>
              <span className="text-[#292D22] font-medium">Product Management</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
              Product Catalog & Inventory
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchProducts}
              className="p-2.5 rounded-xl bg-white border border-[#EAE6D8] text-[#77796D] hover:text-[#292D22] hover:border-[#606B45] transition-all shadow-2xs"
              title="Refresh Catalog"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#606B45]" : ""}`} />
            </button>
            <Link
              href="/admin/products/add"
              className="mp-btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" /> Add Product
            </Link>
          </div>
        </div>

        {/* Metric Cards Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-xs mb-1">
              <span>Total Catalog</span>
              <Package className="w-4 h-4 text-[#606B45]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#292D22] font-heading">
              {counts.total}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-xs mb-1">
              <span>Active on Store</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-emerald-700 font-heading">
              {counts.active}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-xs mb-1">
              <span>Low Stock Alerts</span>
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-amber-700 font-heading">
              {counts.lowStock}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-xs mb-1">
              <span>Drafts & Archived</span>
              <Layers className="w-4 h-4 text-[#77796D]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#77796D] font-heading">
              {(counts.draft || 0) + (counts.archived || 0)}
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-2xl border border-[#EAE6D8] shadow-2xs space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#77796D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search products by name, description, brand, or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="mp-input pl-10 pr-4 py-2.5 text-xs"
              />
            </div>

            {/* Category Dropdown */}
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
              className="mp-input md:w-44 py-2.5 text-xs cursor-pointer bg-white"
            >
              <option value="All">All Categories</option>
              <option value="Outerwear">Outerwear</option>
              <option value="Tops">Tops & Shirts</option>
              <option value="Bottoms">Bottoms & Trousers</option>
              <option value="Knitwear">Knitwear</option>
              <option value="Accessories">Accessories</option>
            </select>

            {/* Sort Select */}
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
              className="mp-input md:w-44 py-2.5 text-xs cursor-pointer bg-white"
            >
              <option value="newest">Newest First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="stock-asc">Stock: Low to High</option>
              <option value="stock-desc">Stock: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-[#F7F5EC] text-xs">
            {[
              { id: "all", label: "All Items", count: counts.total },
              { id: "active", label: "Active", count: counts.active },
              { id: "draft", label: "Drafts", count: counts.draft },
              { id: "low-stock", label: "Low Stock (≤5)", count: counts.lowStock },
              { id: "archived", label: "Archived", count: counts.archived },
            ].map((tab) => (
              <button
                type="button"
                key={tab.id}
                onClick={() => {
                  setSelectedStatus(tab.id);
                  setPagination((prev) => ({ ...prev, page: 1 }));
                }}
                className={`px-3 py-1.5 rounded-xl font-medium transition-all shrink-0 flex items-center gap-1.5 ${
                  selectedStatus === tab.id
                    ? "bg-[#606B45] text-white shadow-2xs"
                    : "text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC]"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                      selectedStatus === tab.id
                        ? "bg-white/20 text-white"
                        : "bg-[#F7F5EC] text-[#77796D]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Products Table */}
        <div className="bg-white rounded-2xl border border-[#EAE6D8] shadow-2xs overflow-hidden">
          {loading ? (
            <div className="py-20 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#606B45] animate-spin mx-auto" />
              <p className="text-xs text-[#77796D]">Loading product catalog...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="py-20 px-4 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F5EC] text-[#858E69] flex items-center justify-center mx-auto">
                <Package className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-[#292D22] font-heading">
                No products found
              </h3>
              <p className="text-xs text-[#77796D] max-w-sm mx-auto">
                {search || selectedCategory !== "All" || selectedStatus !== "all"
                  ? "Try resetting your search or filter options."
                  : "Get started by adding your first product to Mayur Poshak."}
              </p>
              <Link
                href="/admin/products/add"
                className="mp-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold mt-2"
              >
                <Plus className="w-3.5 h-3.5" /> Add New Product
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F7F5EC]/70 text-[#77796D] uppercase tracking-wider text-[10px] font-semibold border-b border-[#EAE6D8]">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Inventory</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6D8]">
                  {products.map((product) => {
                    const isOutOfStock = product.stock <= 0;
                    const isLow = product.stock > 0 && product.stock <= 5;

                    return (
                      <tr key={product._id} className="hover:bg-[#F7F5EC]/30 transition-colors">
                        {/* Product Info */}
                        <td className="py-3.5 px-4 min-w-[240px]">
                          <div className="flex items-center gap-3">
                            <div className="relative w-12 h-14 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                              <Image
                                src={product.image || product.images?.[0] || "/placeholder.jpg"}
                                alt={product.name}
                                fill
                                className="object-cover"
                                unoptimized
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Link
                                  href={`/products/${product.slug || product._id}`}
                                  target="_blank"
                                  className="font-semibold text-[#292D22] hover:text-[#606B45] transition-colors truncate max-w-[200px]"
                                >
                                  {product.name}
                                </Link>
                                {product.isFeatured && (
                                  <span className="bg-amber-100 text-amber-800 text-[9px] px-1.5 py-0.5 rounded font-semibold">
                                    Featured
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#77796D] truncate mt-0.5">
                                SKU: <span className="font-mono">{product.SKU || "N/A"}</span> · Brand: {product.brand}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-3.5 px-4 text-[#292D22]">
                          <span className="px-2.5 py-1 rounded-lg bg-[#F7F5EC] border border-[#EAE6D8] text-[11px] font-medium text-[#414B30]">
                            {product.category}
                          </span>
                        </td>

                        {/* Price */}
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-[#292D22] font-heading">
                            ${Number(product.price).toFixed(2)}
                          </span>
                          {product.originalPrice && (
                            <span className="text-[10px] text-[#77796D] line-through block">
                              ${Number(product.originalPrice).toFixed(2)}
                            </span>
                          )}
                        </td>

                        {/* Stock & Variants */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                              isOutOfStock
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : isLow
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isOutOfStock ? "bg-red-500" : isLow ? "bg-amber-500" : "bg-emerald-500"
                              }`}
                            />
                            {isOutOfStock ? "Out of Stock" : `${product.stock} in stock`}
                          </span>
                          {product.variants && product.variants.length > 0 && (
                            <p className="text-[10px] text-[#77796D] mt-0.5">
                              {product.variants.length} variant{product.variants.length === 1 ? "" : "s"}
                            </p>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`capitalize px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              product.status === "active"
                                ? "bg-emerald-100 text-emerald-800"
                                : product.status === "draft"
                                ? "bg-slate-100 text-slate-700"
                                : "bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            {product.status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/admin/products/edit/${product._id}`}
                              className="p-1.5 text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC] rounded-lg transition-colors"
                              title="Edit product"
                            >
                              <Edit className="w-4 h-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => setProductToDelete(product)}
                              className="p-1.5 text-[#77796D] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete product"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="p-4 border-t border-[#EAE6D8] bg-[#F7F5EC]/40 flex items-center justify-between text-xs text-[#77796D]">
              <span>
                Showing page <strong className="text-[#292D22]">{pagination.page}</strong> of{" "}
                <strong className="text-[#292D22]">{pagination.totalPages}</strong> ({pagination.total} items)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPagination((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                  disabled={pagination.page <= 1}
                  className="p-2 rounded-xl bg-white border border-[#EAE6D8] hover:border-[#606B45] text-[#292D22] disabled:opacity-40 disabled:pointer-events-none transition-all shadow-2xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPagination((prev) => ({
                      ...prev,
                      page: Math.min(pagination.totalPages, prev.page + 1),
                    }))
                  }
                  disabled={pagination.page >= pagination.totalPages}
                  className="p-2 rounded-xl bg-white border border-[#EAE6D8] hover:border-[#606B45] text-[#292D22] disabled:opacity-40 disabled:pointer-events-none transition-all shadow-2xs"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {productToDelete && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#292D22]/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl border border-[#EAE6D8] p-6 sm:p-7 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-[#292D22] text-center font-heading mb-1.5">
              Permanently Delete Product?
            </h3>
            <p className="text-xs text-[#77796D] text-center mb-5">
              Are you sure you want to delete <strong className="text-[#292D22]">{productToDelete.name}</strong>? This action will permanently remove it from the catalog and cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                disabled={isDeleting}
                className="mp-btn-outline flex-1 py-2.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="flex-1 py-2.5 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Delete Forever"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
