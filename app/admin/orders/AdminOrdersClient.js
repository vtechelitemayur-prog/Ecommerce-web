"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Filter,
  RefreshCw,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Package,
  Truck,
  XCircle,
  AlertCircle,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit,
  RotateCcw,
  ShieldAlert,
  Calendar,
  X,
  CreditCard,
  Banknote,
  ArrowUpDown,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import AdminNav from "@/components/admin/AdminNav";

// Consistent Status Badge Configs
export const ORDER_STATUS_CONFIG = {
  pending: {
    label: "Pending",
    bg: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  confirmed: {
    label: "Confirmed",
    bg: "bg-blue-50 text-blue-800 border-blue-200",
    dot: "bg-blue-500",
  },
  processing: {
    label: "Processing",
    bg: "bg-purple-50 text-purple-800 border-purple-200",
    dot: "bg-purple-500",
  },
  shipped: {
    label: "Shipped",
    bg: "bg-indigo-50 text-indigo-800 border-indigo-200",
    dot: "bg-indigo-500",
  },
  delivered: {
    label: "Delivered",
    bg: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-500",
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-red-50 text-red-800 border-red-200",
    dot: "bg-red-500",
  },
  returned: {
    label: "Returned",
    bg: "bg-gray-100 text-gray-700 border-gray-300",
    dot: "bg-gray-500",
  },
};

export const PAYMENT_STATUS_CONFIG = {
  pending: {
    label: "Pending",
    bg: "bg-amber-50 text-amber-800 border-amber-200",
  },
  paid: {
    label: "Paid",
    bg: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  failed: {
    label: "Failed",
    bg: "bg-red-50 text-red-800 border-red-200",
  },
  refunded: {
    label: "Refunded",
    bg: "bg-purple-50 text-purple-800 border-purple-200",
  },
  partially_refunded: {
    label: "Partially Refunded",
    bg: "bg-purple-50 text-purple-800 border-purple-200",
  },
};

export default function AdminOrdersClient() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, authFetch, isAdmin } = useAuth();
  const { showToast } = useCart();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalOrders: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    processingOrders: 0,
    shippedOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    returnedOrders: 0,
    totalRevenue: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });

  // Filter & Search Controls
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sort, setSort] = useState("newest");

  // Action Modals State
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [isRefunding, setIsRefunding] = useState(false);

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
        sort,
      });

      if (search.trim()) params.append("search", search.trim());
      if (orderStatus !== "all") params.append("orderStatus", orderStatus);
      if (paymentStatus !== "all") params.append("paymentStatus", paymentStatus);
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const res = await authFetch(`/api/admin/orders?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to load orders");
      }

      const data = await res.json();
      if (data.success) {
        setOrders(data.orders || []);
        if (data.pagination) setPagination(data.pagination);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error("Error fetching admin orders:", err);
      showToast(err.message || "Could not load orders", "error", "Error");
    } finally {
      setLoading(false);
    }
  }, [
    authFetch,
    pagination.page,
    pagination.limit,
    search,
    orderStatus,
    paymentStatus,
    startDate,
    endDate,
    sort,
    showToast,
  ]);

  useEffect(() => {
    if (!authLoading && isAuthenticated && isAdmin) {
      fetchOrders();
    }
  }, [authLoading, isAuthenticated, isAdmin, fetchOrders]);

  const handleResetFilters = () => {
    setSearch("");
    setOrderStatus("all");
    setPaymentStatus("all");
    setStartDate("");
    setEndDate("");
    setSort("newest");
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  // Open Status Update Modal
  const openStatusModal = (order) => {
    setSelectedOrder(order);
    setNewStatus(order.orderStatus);
    setStatusNote("");
    setIsStatusModalOpen(true);
  };

  // Submit Status Update
  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    try {
      setIsUpdatingStatus(true);
      const res = await authFetch(`/api/admin/orders/${selectedOrder._id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          note: statusNote || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update status");
      }

      showToast(`Order status updated to ${newStatus}`, "success", "Updated");
      setIsStatusModalOpen(false);
      setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      showToast(err.message || "Failed to update order status", "error", "Error");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Open Refund Modal
  const openRefundModal = (order) => {
    setSelectedOrder(order);
    setRefundAmount(String(order.totalAmount || ""));
    setRefundReason("");
    setIsRefundModalOpen(true);
  };

  // Submit Refund
  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const amountNum = parseFloat(refundAmount);
    if (isNaN(amountNum) || amountNum <= 0 || amountNum > selectedOrder.totalAmount) {
      showToast(`Please enter a valid amount up to $${selectedOrder.totalAmount}`, "error");
      return;
    }

    try {
      setIsRefunding(true);
      const res = await authFetch(`/api/admin/orders/${selectedOrder._id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountNum,
          reason: refundReason || "Admin approved refund",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process refund");
      }

      showToast(
        `Refund of $${amountNum.toFixed(2)} processed successfully`,
        "success",
        "Refund Issued"
      );
      setIsRefundModalOpen(false);
      setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      showToast(err.message || "Refund failed", "error", "Error");
    } finally {
      setIsRefunding(false);
    }
  };

  // Open Cancel Modal
  const openCancelModal = (order) => {
    setSelectedOrder(order);
    setCancelReason("");
    setIsCancelModalOpen(true);
  };

  // Submit Cancel
  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    try {
      setIsCancelling(true);
      const res = await authFetch(`/api/admin/orders/${selectedOrder._id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: cancelReason || "Cancelled by administrator",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to cancel order");
      }

      showToast("Order cancelled and inventory restored if applicable", "info", "Cancelled");
      setIsCancelModalOpen(false);
      setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      showToast(err.message || "Failed to cancel order", "error", "Error");
    } finally {
      setIsCancelling(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#77796D]">Verifying administrator credentials...</p>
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
            Administrator Access Required
          </h2>
          <p className="text-xs text-[#77796D] mb-6">
            You must be signed in with an authorized Mayur Poshak administrator account to access order management and customer fulfillments.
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
    <div className="min-h-screen bg-[#F7F5EC] pb-16">
      <AdminNav />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#77796D] mb-1">
              <Link href="/" className="hover:text-[#292D22]">Storefront</Link>
              <span>/</span>
              <span className="text-[#292D22] font-medium">Orders Management</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
              Customer Orders & Fulfillment
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchOrders}
              className="px-3.5 py-2 rounded-xl bg-white border border-[#EAE6D8] text-[#77796D] hover:text-[#292D22] hover:border-[#606B45] text-xs font-semibold inline-flex items-center gap-2 shadow-2xs transition-all"
              title="Refresh Orders"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#606B45]" : ""}`} />
              Refresh Data
            </button>
          </div>
        </div>

        {/* 8 Overview Summary Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {/* 1. Total Orders */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span className="truncate">Total Orders</span>
              <ShoppingBag className="w-3.5 h-3.5 text-[#606B45]" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-[#292D22] font-heading">
              {stats.totalOrders}
            </p>
          </div>

          {/* 2. Pending */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span>Pending</span>
              <Clock className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-amber-700 font-heading">
              {stats.pendingOrders}
            </p>
          </div>

          {/* 3. Confirmed */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span>Confirmed</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-blue-700 font-heading">
              {stats.confirmedOrders}
            </p>
          </div>

          {/* 4. Processing */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span>Processing</span>
              <Package className="w-3.5 h-3.5 text-purple-600" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-purple-700 font-heading">
              {stats.processingOrders}
            </p>
          </div>

          {/* 5. Shipped */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span>Shipped</span>
              <Truck className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-indigo-700 font-heading">
              {stats.shippedOrders}
            </p>
          </div>

          {/* 6. Delivered */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span>Delivered</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-emerald-700 font-heading">
              {stats.deliveredOrders}
            </p>
          </div>

          {/* 7. Cancelled */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span>Cancelled</span>
              <XCircle className="w-3.5 h-3.5 text-red-600" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-red-700 font-heading">
              {stats.cancelledOrders}
            </p>
          </div>

          {/* 8. Total Revenue */}
          <div className="bg-white p-3.5 rounded-2xl border border-[#EAE6D8] shadow-2xs col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-[#77796D] text-[11px] mb-1">
              <span className="truncate">Paid Revenue</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <p className="text-lg sm:text-xl font-bold text-emerald-800 font-heading truncate">
              ${stats.totalRevenue.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Filter, Search & Date Controls Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#EAE6D8] shadow-2xs space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Search Input */}
            <div className="relative md:col-span-4">
              <Search className="w-4 h-4 text-[#77796D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search order #, customer, email, phone..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                className="mp-input pl-10 pr-4 py-2.5 text-xs w-full"
              />
            </div>

            {/* Order Status Filter */}
            <div className="md:col-span-2">
              <select
                value={orderStatus}
                onChange={(e) => {
                  setOrderStatus(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                className="mp-input px-3 py-2.5 text-xs w-full bg-white"
              >
                <option value="all">All Order Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
                <option value="returned">Returned</option>
              </select>
            </div>

            {/* Payment Status Filter */}
            <div className="md:col-span-2">
              <select
                value={paymentStatus}
                onChange={(e) => {
                  setPaymentStatus(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                className="mp-input px-3 py-2.5 text-xs w-full bg-white"
              >
                <option value="all">All Payments</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
                <option value="partially_refunded">Partially Refunded</option>
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="md:col-span-2">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                className="mp-input px-3 py-2.5 text-xs w-full bg-white"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
                <option value="amount-desc">Amount: High to Low</option>
                <option value="amount-asc">Amount: Low to High</option>
              </select>
            </div>

            {/* Reset Button */}
            <div className="md:col-span-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="w-full py-2.5 px-3 rounded-xl border border-[#EAE6D8] hover:border-[#858E69] text-xs font-semibold text-[#77796D] hover:text-[#292D22] bg-[#F7F5EC]/60 hover:bg-[#F7F5EC] transition-colors text-center"
              >
                Reset Filters
              </button>
            </div>
          </div>

          {/* Date Range Strip */}
          <div className="pt-3 border-t border-[#F7F5EC] flex flex-wrap items-center gap-3 text-xs text-[#77796D]">
            <span className="flex items-center gap-1.5 font-medium text-[#292D22]">
              <Calendar className="w-3.5 h-3.5 text-[#606B45]" /> Filter by Date Range:
            </span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                className="mp-input px-2.5 py-1.5 text-xs bg-white"
              />
              <span>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPagination((p) => ({ ...p, page: 1 }));
                }}
                className="mp-input px-2.5 py-1.5 text-xs bg-white"
              />
            </div>
          </div>
        </div>

        {/* Orders Table Card */}
        <div className="bg-white rounded-3xl border border-[#EAE6D8] shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-16 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-[#77796D]">Loading orders records...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-16 text-center max-w-sm mx-auto space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F5EC] text-[#858E69] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-6 h-6 stroke-[1.5]" />
              </div>
              <h3 className="text-sm font-semibold text-[#292D22]">No orders found</h3>
              <p className="text-xs text-[#77796D]">
                No customer orders match your current filter parameters or search term.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mp-btn-primary px-4 py-2 text-xs"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F5EC]/80 border-b border-[#EAE6D8] text-[11px] font-semibold text-[#77796D] uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">Order ID</th>
                    <th scope="col" className="px-5 py-3.5">Customer</th>
                    <th scope="col" className="px-5 py-3.5">Date</th>
                    <th scope="col" className="px-5 py-3.5 text-right">Total</th>
                    <th scope="col" className="px-5 py-3.5">Method</th>
                    <th scope="col" className="px-5 py-3.5">Payment</th>
                    <th scope="col" className="px-5 py-3.5">Order Status</th>
                    <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7F5EC]">
                  {orders.map((order) => {
                    const statusCfg = ORDER_STATUS_CONFIG[order.orderStatus] || ORDER_STATUS_CONFIG.pending;
                    const paymentCfg = PAYMENT_STATUS_CONFIG[order.paymentStatus] || PAYMENT_STATUS_CONFIG.pending;
                    const orderDate = new Date(order.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    });
                    const orderTime = new Date(order.createdAt).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    });

                    const isRefundEligible = order.paymentStatus === "paid";
                    const isCancelEligible = !["cancelled", "delivered", "returned"].includes(order.orderStatus);

                    return (
                      <tr
                        key={order._id}
                        className="hover:bg-[#F7F5EC]/40 transition-colors group"
                      >
                        {/* Order ID */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <Link
                            href={`/admin/orders/${order._id}`}
                            className="font-mono font-bold text-xs text-[#292D22] hover:text-[#606B45] hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <span className="block text-[10px] text-[#77796D] mt-0.5">
                            {order.items?.length || 0} item{(order.items?.length || 0) === 1 ? "" : "s"}
                          </span>
                        </td>

                        {/* Customer */}
                        <td className="px-5 py-4">
                          <p className="font-semibold text-[#292D22] truncate max-w-[150px]">
                            {order.shippingAddress?.fullName || order.user?.name || "Guest Customer"}
                          </p>
                          <p className="text-[11px] text-[#77796D] truncate max-w-[150px]">
                            {order.shippingAddress?.email || order.user?.email || "—"}
                          </p>
                        </td>

                        {/* Date */}
                        <td className="px-5 py-4 whitespace-nowrap text-[#77796D]">
                          <span className="text-[#292D22] font-medium block">{orderDate}</span>
                          <span className="text-[10px]">{orderTime}</span>
                        </td>

                        {/* Total */}
                        <td className="px-5 py-4 whitespace-nowrap text-right">
                          <span className="font-bold text-sm text-[#292D22] font-heading">
                            ${order.totalAmount?.toFixed(2)}
                          </span>
                        </td>

                        {/* Method */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="capitalize text-[#77796D] font-medium inline-flex items-center gap-1.5">
                            {order.paymentMethod === "stripe" ? (
                              <>
                                <CreditCard className="w-3.5 h-3.5 text-[#606B45]" />
                                Stripe
                              </>
                            ) : (
                              <>
                                <Banknote className="w-3.5 h-3.5 text-[#606B45]" />
                                COD
                              </>
                            )}
                          </span>
                        </td>

                        {/* Payment Status */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${paymentCfg.bg}`}
                          >
                            {paymentCfg.label}
                          </span>
                        </td>

                        {/* Order Status */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusCfg.bg}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                            {statusCfg.label}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 whitespace-nowrap text-right space-x-1.5">
                          <Link
                            href={`/admin/orders/${order._id}`}
                            className="p-1.5 rounded-lg border border-[#EAE6D8] hover:border-[#606B45] hover:bg-[#F7F5EC] text-[#77796D] hover:text-[#292D22] inline-flex items-center justify-center transition-colors"
                            title="View Full Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>

                          <button
                            type="button"
                            onClick={() => openStatusModal(order)}
                            className="p-1.5 rounded-lg border border-[#EAE6D8] hover:border-[#606B45] hover:bg-[#F7F5EC] text-[#77796D] hover:text-[#292D22] inline-flex items-center justify-center transition-colors"
                            title="Update Status"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>

                          {isRefundEligible && (
                            <button
                              type="button"
                              onClick={() => openRefundModal(order)}
                              className="p-1.5 rounded-lg border border-purple-200 hover:border-purple-400 bg-purple-50/50 hover:bg-purple-50 text-purple-700 inline-flex items-center justify-center transition-colors"
                              title="Process Refund"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {isCancelEligible && (
                            <button
                              type="button"
                              onClick={() => openCancelModal(order)}
                              className="p-1.5 rounded-lg border border-red-200 hover:border-red-400 bg-red-50/50 hover:bg-red-50 text-red-600 inline-flex items-center justify-center transition-colors"
                              title="Cancel Order"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {!loading && orders.length > 0 && (
            <div className="px-6 py-4 border-t border-[#EAE6D8] flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#F7F5EC]/40 text-xs text-[#77796D]">
              <div>
                Showing page <strong className="text-[#292D22]">{pagination.page}</strong> of{" "}
                <strong className="text-[#292D22]">{pagination.pages}</strong> ({pagination.total} total orders)
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                  className="px-3 py-1.5 rounded-xl border border-[#EAE6D8] bg-white text-[#77796D] hover:text-[#292D22] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium inline-flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                  className="px-3 py-1.5 rounded-xl border border-[#EAE6D8] bg-white text-[#77796D] hover:text-[#292D22] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium inline-flex items-center gap-1 transition-colors"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 1. Status Update Modal */}
      {isStatusModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292D22]/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F7F5EC]">
              <h3 className="text-base font-semibold text-[#292D22]">
                Update Order Status
              </h3>
              <button
                type="button"
                onClick={() => setIsStatusModalOpen(false)}
                className="p-1 rounded-lg text-[#77796D] hover:text-[#292D22]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#77796D]">
              Updating status for Order <strong className="text-[#292D22] font-mono">{selectedOrder.orderNumber}</strong>.
            </p>

            <form onSubmit={handleStatusSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                  Select Status *
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="mp-input px-3.5 py-2.5 text-xs w-full bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="returned">Returned</option>
                </select>
                <p className="text-[10px] text-[#77796D] mt-1">
                  Note: Updating status does not alter payment status. Marking orders paid requires verified payment confirmation.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                  Status Note / Audit Reason (optional)
                </label>
                <textarea
                  rows={3}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="e.g. Package handed over to courier service with tracking #..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE6D8] text-xs focus:outline-none focus:border-[#606B45] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsStatusModalOpen(false)}
                  disabled={isUpdatingStatus}
                  className="px-4 py-2.5 rounded-xl border border-[#EAE6D8] text-xs font-semibold text-[#77796D] hover:bg-[#F7F5EC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingStatus}
                  className="mp-btn-primary px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
                >
                  {isUpdatingStatus ? "Updating..." : "Save Status"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Process Refund Modal */}
      {isRefundModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292D22]/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F7F5EC]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <h3 className="text-base font-semibold text-[#292D22]">
                  Process Refund
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsRefundModalOpen(false)}
                className="p-1 rounded-lg text-[#77796D] hover:text-[#292D22]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F7F5EC] p-3.5 rounded-xl border border-[#EAE6D8] text-xs space-y-1">
              <div className="flex justify-between text-[#77796D]">
                <span>Order Total:</span>
                <strong className="text-[#292D22]">${selectedOrder.totalAmount?.toFixed(2)}</strong>
              </div>
              <div className="flex justify-between text-[#77796D]">
                <span>Payment Method:</span>
                <span className="capitalize text-[#292D22] font-medium">{selectedOrder.paymentMethod}</span>
              </div>
              {selectedOrder.stripePaymentIntentId && (
                <div className="flex justify-between text-[#77796D] text-[10px] font-mono">
                  <span>Stripe Intent:</span>
                  <span className="truncate max-w-[150px]">{selectedOrder.stripePaymentIntentId}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleRefundSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                  Refund Amount ($) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedOrder.totalAmount}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="mp-input px-3.5 py-2.5 text-xs w-full bg-white font-medium"
                  required
                />
                <p className="text-[10px] text-[#77796D] mt-1">
                  Full refund of ${selectedOrder.totalAmount?.toFixed(2)} will automatically restore item inventory.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                  Refund Reason (Audit Log)
                </label>
                <textarea
                  rows={2}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Customer requested return, defective item, etc."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE6D8] text-xs focus:outline-none focus:border-[#606B45] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRefundModalOpen(false)}
                  disabled={isRefunding}
                  className="px-4 py-2.5 rounded-xl border border-[#EAE6D8] text-xs font-semibold text-[#77796D] hover:bg-[#F7F5EC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isRefunding}
                  className="px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {isRefunding ? "Processing Refund..." : "Execute Refund"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Cancel Order Modal */}
      {isCancelModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#292D22]/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#292D22]">
                  Cancel Order #{selectedOrder.orderNumber}?
                </h3>
                <p className="text-xs text-[#77796D]">
                  Any deducted product stock will be automatically restored to the inventory.
                </p>
              </div>
            </div>

            <form onSubmit={handleCancelSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                  Cancellation Reason
                </label>
                <textarea
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Out of stock, fraudulent order, customer request..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE6D8] text-xs focus:outline-none focus:border-[#606B45] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  disabled={isCancelling}
                  className="px-4 py-2.5 rounded-xl border border-[#EAE6D8] text-xs font-semibold text-[#77796D] hover:bg-[#F7F5EC]"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={isCancelling}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {isCancelling ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
