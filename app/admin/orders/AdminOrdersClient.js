"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import {
  RefreshCw,
  ShoppingBag,
  Clock,
  Truck,
  DollarSign,
  SlidersHorizontal,
  MoreHorizontal,
  Eye,
  Edit,
  RotateCcw,
  XCircle,
  RotateCw,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  canOrderBeCancelled,
  canOrderBeRefunded,
  formatOrderCurrency,
  formatOrderDate,
  getAllowedNextStatuses,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from "@/lib/order-status";
import {
  Alert,
  Badge,
  Button,
  Card,
  DropdownMenu,
  FilterSelect,
  FormField,
  Input,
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
import { EmptyState, ErrorState } from "@/components/feedback";
import { SearchInput } from "@/components/forms";

const OrderActionModals = dynamic(
  () => import("@/components/admin/orders/OrderActionModals"),
  {
    loading: () => (
      <Modal isOpen hideCloseButton title="Loading order action">
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </Modal>
    ),
  },
);
const OrderDetailsModal = dynamic(
  () => import("@/components/admin/orders/OrderDetailsModal"),
  {
    loading: () => (
      <Modal isOpen hideCloseButton title="Loading order details" size="xl">
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
        </div>
      </Modal>
    ),
  },
);

const PAYMENT_STATUS_OPTIONS = [
  { value: "all", label: "All Payment Statuses" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "partially_refunded", label: "Partially Refunded" },
  { value: "refunded", label: "Refunded" },
];

const ORDER_SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "amount-desc", label: "Total: High to Low" },
  { value: "amount-asc", label: "Total: Low to High" },
];

export default function AdminOrdersClient() {
  const {
    isAuthenticated,
    isLoading: authLoading,
    authFetch,
    isAdmin,
    hasPermission,
  } = useAuth();
  const { showToast } = useCart();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    pages: 1,
  });

  // Search, Tabs & Advanced Filters
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sort, setSort] = useState("newest");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Active row modal
  const [activeOrder, setActiveOrder] = useState(null);
  const [detailsOrder, setDetailsOrder] = useState(null);
  const [modalType, setModalType] = useState(null);
  const [updatingOrderIds, setUpdatingOrderIds] = useState(() => new Set());
  const requestSeqRef = useRef(0);
  const requestControllerRef = useRef(null);
  const statsLoadedRef = useRef(false);

  // Debounce search input to prevent duplicate/rapid requests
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

  const dateRangeError =
    startDate && endDate && new Date(startDate) > new Date(endDate)
      ? "Start date cannot be later than end date."
      : "";

  const fetchOrders = useCallback(async (options = {}) => {
    if (dateRangeError) return;

    const silent = options?.silent === true;
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const seq = ++requestSeqRef.current;
    try {
      if (!silent) setLoading(true);
      setFetchError("");

      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
        sort,
        includeStats: String(options?.includeStats ?? !statsLoadedRef.current),
      });

      if (debouncedSearch) params.append("search", debouncedSearch);
      if (orderStatus !== "all") params.append("orderStatus", orderStatus);
      if (paymentStatus !== "all") params.append("paymentStatus", paymentStatus);
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const res = await authFetch(`/api/admin/orders?${params.toString()}`, {
        signal: controller.signal,
      });
      const data = await res.json();

      if (seq !== requestSeqRef.current) return;

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not load orders");
      }

      setOrders(data.orders || []);
      if (data.pagination) {
        const nextTotalPages = Math.max(1, data.pagination.pages ?? 1);
        setPagination((prev) => ({
          ...prev,
          total: data.pagination.total ?? 0,
          pages: nextTotalPages,
          page: Math.min(prev.page, nextTotalPages),
        }));
      }
      if (data.stats) {
        setStats(data.stats);
        statsLoadedRef.current = true;
      }
    } catch (err) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      console.error("Error fetching admin orders:", err);
      setFetchError(err.message || "Could not load orders");
      if (!silent) {
        showToast(err.message || "Could not load orders", "error", "Error");
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    authFetch,
    dateRangeError,
    debouncedSearch,
    endDate,
    orderStatus,
    pagination.limit,
    pagination.page,
    paymentStatus,
    showToast,
    sort,
    startDate,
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

  const handleInlineStatusChange = useCallback(
    async (order, nextStatus) => {
      if (nextStatus === order.orderStatus) return;

      if (nextStatus === "cancelled") {
        if (!hasPermission("orders.cancel")) return;
        setActiveOrder(order);
        setModalType("cancel");
        return;
      }

      if (!hasPermission("orders.update")) return;

      const orderId = order._id || order.id;
      setUpdatingOrderIds((current) => new Set(current).add(orderId));

      try {
        const response = await authFetch(`/api/admin/orders/${orderId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        });
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || "Could not update order status");
        }

        setOrders((current) =>
          current.map((item) =>
            (item._id || item.id) === orderId ? data.order : item,
          ),
        );
        showToast(
          `Order ${order.orderNumber} updated to ${getOrderStatusMeta(nextStatus).label}`,
          "success",
          "Status Updated",
        );
        await fetchOrders({ silent: true, includeStats: true });
      } catch (error) {
        showToast(
          error.message || "Could not update order status",
          "error",
          "Update Failed",
        );
      } finally {
        setUpdatingOrderIds((current) => {
          const next = new Set(current);
          next.delete(orderId);
          return next;
        });
      }
    },
    [authFetch, fetchOrders, hasPermission, showToast],
  );

  useEffect(() => {
    if (!authLoading && isAuthenticated && isAdmin && hasPermission("orders.view")) {
      fetchOrders();
    }
    return () => {
      requestSeqRef.current += 1;
      requestControllerRef.current?.abort();
    };
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, fetchOrders]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin || !hasPermission("orders.view")) {
      return;
    }

    const refreshVisibleOrders = () => {
      if (document.visibilityState === "visible") {
        void fetchOrders({ silent: true, includeStats: false });
      }
    };
    const interval = setInterval(refreshVisibleOrders, 15000);
    document.addEventListener("visibilitychange", refreshVisibleOrders);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshVisibleOrders);
    };
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, fetchOrders]);

  const handleResetFilters = () => {
    if (
      debouncedSearch ||
      orderStatus !== "all" ||
      paymentStatus !== "all" ||
      startDate ||
      endDate ||
      sort !== "newest" ||
      pagination.page !== 1
    ) {
      requestSeqRef.current += 1;
    }
    setSearchInput("");
    setDebouncedSearch("");
    setOrderStatus("all");
    setPaymentStatus("all");
    setStartDate("");
    setEndDate("");
    setSort("newest");
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const activeAdvancedCount =
    (paymentStatus !== "all" ? 1 : 0) +
    (startDate ? 1 : 0) +
    (endDate ? 1 : 0) +
    (sort !== "newest" ? 1 : 0);

  const hasAnyFilter =
    Boolean(searchInput.trim()) ||
    orderStatus !== "all" ||
    activeAdvancedCount > 0;

  const statusTabs = [
    { id: "all", label: "All Orders", count: stats?.totalOrders },
    { id: "pending", label: "Pending", count: stats?.pendingOrders },
    { id: "confirmed", label: "Confirmed", count: stats?.confirmedOrders },
    { id: "processing", label: "Processing", count: stats?.processingOrders },
    { id: "shipped", label: "Shipped", count: stats?.shippedOrders },
    { id: "delivered", label: "Delivered", count: stats?.deliveredOrders },
    { id: "cancelled", label: "Cancelled", count: stats?.cancelledOrders },
  ];

  const summaryCards = [
    {
      label: "Total Orders",
      value: stats ? String(stats.totalOrders ?? 0) : "—",
      hint: "All recorded orders",
      icon: ShoppingBag,
      tone: "text-[#606B45] bg-[#F7F5EC]",
    },
    {
      label: "Pending / Needs Attention",
      value: stats ? String(stats.needsAttentionOrders ?? 0) : "—",
      hint: "Awaiting payment or failed",
      icon: Clock,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: "Orders In Progress",
      value: stats ? String(stats.inProgressOrders ?? 0) : "—",
      hint: "Confirmed, processing & shipped",
      icon: Truck,
      tone: "text-blue-700 bg-blue-50",
    },
    {
      label: "Paid Revenue",
      value: stats ? formatOrderCurrency(stats.totalRevenue ?? 0, "usd") : "—",
      hint: "Net captured payments",
      icon: DollarSign,
      tone: "text-emerald-700 bg-emerald-50",
    },
  ];

  const buildRowActions = (order) => {
    const items = [
      {
        label: "View Details",
        icon: <Eye className="w-3.5 h-3.5" />,
        onClick: () => setDetailsOrder(order),
      },
    ];

    const hasPermittedStatusChange = getAllowedNextStatuses(
      order.orderStatus,
    ).some(
      (status) =>
        status !== "cancelled" || hasPermission("orders.cancel"),
    );

    if (hasPermission("orders.update") && hasPermittedStatusChange) {
      items.push({
        label: "Update Status",
        icon: <Edit className="w-3.5 h-3.5" />,
        onClick: () => {
          setActiveOrder(order);
          setModalType("status");
        },
      });
    }

    if (hasPermission("orders.refund") && canOrderBeRefunded(order)) {
      items.push({
        label: "Process Refund",
        icon: <RotateCcw className="w-3.5 h-3.5" />,
        onClick: () => {
          setActiveOrder(order);
          setModalType("refund");
        },
      });
    }

    if (hasPermission("orders.cancel") && canOrderBeCancelled(order)) {
      items.push({ type: "divider" });
      items.push({
        label: "Cancel Order",
        variant: "danger",
        icon: <XCircle className="w-3.5 h-3.5" />,
        onClick: () => {
          setActiveOrder(order);
          setModalType("cancel");
        },
      });
    }

    return items;
  };

  const renderOrderStatus = (order) => {
    const editableStatuses = getAllowedNextStatuses(order.orderStatus).filter(
      (status) =>
        status === "cancelled"
          ? hasPermission("orders.cancel")
          : hasPermission("orders.update"),
    );

    if (editableStatuses.length === 0) {
      const statusMeta = getOrderStatusMeta(order.orderStatus);
      return (
        <Badge
          variant={statusMeta.variant}
          size="xs"
          dot
          dotClassName={statusMeta.dotClass}
        >
          {statusMeta.label}
        </Badge>
      );
    }

    const statusOptions = [order.orderStatus, ...editableStatuses].map(
      (status) => ({
        value: status,
        label: getOrderStatusMeta(status).label,
      }),
    );
    const orderId = order._id || order.id;

    return (
      <FilterSelect
        id={`order-status-${orderId}`}
        ariaLabel={`Change status for order ${order.orderNumber}`}
        value={order.orderStatus}
        options={statusOptions}
        minMenuWidth={144}
        loading={updatingOrderIds.has(orderId)}
        onValueChange={(status) => handleInlineStatusChange(order, status)}
        className="!h-7 !w-[108px] !rounded-full !px-2 !py-0 !text-[10px]"
      />
    );
  };

  if (!authLoading && (!isAuthenticated || !isAdmin || !hasPermission("orders.view"))) {
    return (
      <ErrorState
        variant="warning"
        title="Administrator Access Required"
        description="You need an authorized account with order viewing permission to access customer orders."
        action={
          <Button href="/admin/login" size="sm">
            Sign In to Admin Portal
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* A. Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[#77796D]">
          Manage, track and fulfill customer orders.
        </p>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchOrders({ includeStats: true })}
          disabled={loading}
          leftIcon={
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#606B45]" : ""}`}
            />
          }
          className="self-start sm:self-auto"
        >
          Refresh
        </Button>
      </div>

      {/* B. Four Operational Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {summaryCards.map(({ label, value, hint, icon: Icon, tone }) => (
          <Card key={label} padding="sm" className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#77796D] truncate">{label}</p>
              <p className="text-xl sm:text-2xl font-bold text-[#292D22] font-heading mt-1 truncate">
                {value}
              </p>
              <p className="text-[11px] text-[#77796D] mt-0.5 truncate">{hint}</p>
            </div>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-[#EAE6D8]/80 ${tone}`}
            >
              <Icon className="w-4 h-4" />
            </div>
          </Card>
        ))}
      </div>

      {/* C & D. Status Tabs, Search, Advanced Filters & Orders Table */}
      <Card padding="none" className="overflow-hidden">
        {/* Compact Status Tabs */}
        <div className="px-4 pt-3.5 pb-3 border-b border-[#EAE6D8] bg-[#F7F5EC]/35">
          <Tabs
            items={statusTabs}
            value={orderStatus}
            variant="admin"
            onChange={(tabId) => {
              setOrderStatus(tabId);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          />
        </div>

        {/* Primary Search & Filter Bar */}
        <div className="p-4 border-b border-[#EAE6D8] space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <SearchInput
              size="sm"
              wrapperClassName="flex-1"
              placeholder="Search by order #, customer name, email, or phone..."
              value={searchInput}
              loading={
                Boolean(searchInput.trim()) &&
                (loading || searchInput.trim() !== debouncedSearch)
              }
              onChange={(e) => handleSearchChange(e.target.value)}
              onClear={handleSearchClear}
            />

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant={showAdvancedFilters || activeAdvancedCount > 0 ? "subtle" : "outline"}
                size="sm"
                onClick={() => setShowAdvancedFilters((prev) => !prev)}
                leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
              >
                <span>Filters</span>
                {activeAdvancedCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#606B45] text-white leading-none">
                    {activeAdvancedCount}
                  </span>
                )}
              </Button>

              {hasAnyFilter && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  leftIcon={<RotateCw className="w-3.5 h-3.5" />}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* Collapsible Advanced Filters */}
          {showAdvancedFilters && (
            <div className="pt-3 border-t border-[#F7F5EC] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-fade-in">
              <FormField label="Payment Status" htmlFor="filter-payment-status">
                <FilterSelect
                  id="filter-payment-status"
                  value={paymentStatus}
                  options={PAYMENT_STATUS_OPTIONS}
                  onValueChange={(value) => {
                    setPaymentStatus(value);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                />
              </FormField>

              <FormField label="Sort Order" htmlFor="filter-sort">
                <FilterSelect
                  id="filter-sort"
                  value={sort}
                  options={ORDER_SORT_OPTIONS}
                  onValueChange={(value) => {
                    setSort(value);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                />
              </FormField>

              <FormField label="From Date" htmlFor="filter-start-date">
                <Input
                  id="filter-start-date"
                  type="date"
                  size="sm"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  error={Boolean(dateRangeError)}
                  className="bg-white"
                />
              </FormField>

              <FormField label="To Date" htmlFor="filter-end-date">
                <Input
                  id="filter-end-date"
                  type="date"
                  size="sm"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  error={Boolean(dateRangeError)}
                  className="bg-white"
                />
              </FormField>
            </div>
          )}

          {dateRangeError && (
            <Alert variant="error">{dateRangeError}</Alert>
          )}
        </div>

        {/* E. Orders Table / States */}
        {loading && orders.length === 0 ? (
          <div className="p-5 space-y-3">
            {[...Array(5)].map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full rounded-xl" />
            ))}
          </div>
        ) : fetchError && orders.length === 0 ? (
          <div className="p-8">
            <ErrorState
              centered={false}
              title="Could not load orders"
              description={fetchError}
              action={
                <Button
                  size="sm"
                  onClick={() => fetchOrders({ includeStats: true })}
                >
                  Retry
                </Button>
              }
            />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            bordered={false}
            icon={<ShoppingBag className="w-7 h-7 stroke-[1.5]" />}
            title="No orders found"
            description={
              hasAnyFilter
                ? "No orders match your current search or filter criteria."
                : "Customer orders will appear here once placed."
            }
            action={
              hasAnyFilter ? (
                <Button variant="outline" size="sm" onClick={handleResetFilters}>
                  Clear Filters
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div
              className={`hidden md:block transition-opacity duration-150 ${
                loading ? "opacity-60 pointer-events-none" : ""
              }`}
            >
              <Table>
                <TableHeader>
                  <TableRow interactive={false}>
                    <TableHead>Order Number</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Order Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const orderId = order._id || order.id;
                    const paymentMeta = getPaymentStatusMeta(order.paymentStatus);
                    const itemCount = (order.items || []).reduce(
                      (sum, item) => sum + (Number(item.quantity) || 1),
                      0
                    );
                    const customerName =
                      order.shippingAddress?.fullName ||
                      order.user?.name ||
                      "Guest Customer";
                    const customerEmail =
                      order.shippingAddress?.email || order.user?.email || "—";

                    return (
                      <TableRow key={orderId}>
                        <TableCell className="whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDetailsOrder(order)}
                            className="font-mono font-semibold text-[#292D22] hover:text-[#606B45] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#606B45]/40 rounded-sm"
                          >
                            {order.orderNumber}
                          </button>
                        </TableCell>

                        <TableCell>
                          <div className="min-w-0 max-w-[200px]">
                            <p className="font-medium text-[#292D22] truncate">
                              {customerName}
                            </p>
                            <p className="text-[11px] text-[#77796D] truncate">
                              {customerEmail}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="whitespace-nowrap text-[#77796D]">
                          {formatOrderDate(order.createdAt)}
                        </TableCell>

                        <TableCell className="whitespace-nowrap text-[#292D22]">
                          {itemCount} {itemCount === 1 ? "item" : "items"}
                        </TableCell>

                        <TableCell className="whitespace-nowrap text-right font-heading font-semibold text-[#292D22]">
                          {formatOrderCurrency(order.totalAmount, order.currency)}
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          <Badge variant={paymentMeta.variant} size="xs">
                            {paymentMeta.label}
                          </Badge>
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          {renderOrderStatus(order)}
                        </TableCell>

                        <TableCell className="whitespace-nowrap text-right">
                          <DropdownMenu
                            items={buildRowActions(order)}
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Actions for order ${order.orderNumber}`}
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            }
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Responsive Order Cards */}
            <div
              className={`md:hidden divide-y divide-[#EAE6D8] transition-opacity duration-150 ${
                loading ? "opacity-60 pointer-events-none" : ""
              }`}
            >
              {orders.map((order) => {
                const orderId = order._id || order.id;
                const paymentMeta = getPaymentStatusMeta(order.paymentStatus);
                const itemCount = (order.items || []).reduce(
                  (sum, item) => sum + (Number(item.quantity) || 1),
                  0
                );
                const customerName =
                  order.shippingAddress?.fullName ||
                  order.user?.name ||
                  "Guest Customer";

                return (
                  <div key={orderId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setDetailsOrder(order)}
                          className="font-mono text-xs font-bold text-[#292D22] hover:text-[#606B45] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#606B45]/40 rounded-sm"
                        >
                          {order.orderNumber}
                        </button>
                        <p className="text-xs font-medium text-[#292D22] truncate mt-0.5">
                          {customerName}
                        </p>
                        <p className="text-[11px] text-[#77796D]">
                          {formatOrderDate(order.createdAt)} · {itemCount}{" "}
                          {itemCount === 1 ? "item" : "items"}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-heading font-semibold text-sm text-[#292D22]">
                          {formatOrderCurrency(order.totalAmount, order.currency)}
                        </span>
                        <DropdownMenu
                          items={buildRowActions(order)}
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for order ${order.orderNumber}`}
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          }
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {renderOrderStatus(order)}
                      <Badge variant={paymentMeta.variant} size="xs">
                        Payment: {paymentMeta.label}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              page={pagination.page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              pageSize={pagination.limit}
              itemLabel="orders"
              disabled={loading}
              onPageChange={(nextPage) =>
                setPagination((prev) => ({ ...prev, page: nextPage }))
              }
            />
          </>
        )}
      </Card>

      {/* Shared Update Status / Cancel / Refund Modals */}
      {activeOrder && modalType && (
        <OrderActionModals
          order={activeOrder}
          modalType={modalType}
          onClose={() => {
            setModalType(null);
            setActiveOrder(null);
          }}
          onSuccess={() => fetchOrders({ silent: true, includeStats: true })}
        />
      )}
      {detailsOrder && (
        <OrderDetailsModal
          order={detailsOrder}
          isOpen
          onClose={() => setDetailsOrder(null)}
        />
      )}
    </div>
  );
}
