"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Package,
  Calendar,
  CreditCard,
  ChevronRight,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Truck,
  AlertCircle,
  XCircle,
  Filter,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const STATUS_CONFIG = {
  pending: {
    label: "Pending",
    bg: "bg-amber-50 text-amber-700 border-amber-200",
    icon: Clock,
  },
  confirmed: {
    label: "Confirmed",
    bg: "bg-blue-50 text-blue-700 border-blue-200",
    icon: CheckCircle2,
  },
  processing: {
    label: "Processing",
    bg: "bg-purple-50 text-purple-700 border-purple-200",
    icon: Package,
  },
  shipped: {
    label: "Shipped",
    bg: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: Truck,
  },
  delivered: {
    label: "Delivered",
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: CheckCircle2,
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-red-50 text-red-700 border-red-200",
    icon: XCircle,
  },
  returned: {
    label: "Returned",
    bg: "bg-gray-100 text-gray-700 border-gray-300",
    icon: AlertCircle,
  },
};

export default function OrdersClient() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, authFetch } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login?redirect=/orders");
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    async function fetchOrders() {
      if (!isAuthenticated) return;
      setLoading(true);
      try {
        const statusQuery = activeTab !== "all" ? `&status=${activeTab}` : "";
        const res = await authFetch(`/api/orders?page=${page}&limit=10${statusQuery}`);
        const data = await res.json();

        if (res.ok && data.success) {
          setOrders(data.orders || []);
          setPagination(data.pagination || { total: 0, pages: 1 });
        }
      } catch (err) {
        console.error("Failed to load orders:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchOrders();
  }, [isAuthenticated, activeTab, page, authFetch]);

  if (authLoading || (!isAuthenticated && loading)) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#77796D]">Loading your orders...</p>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: "all", label: "All Orders" },
    { id: "confirmed", label: "Confirmed" },
    { id: "processing", label: "Processing" },
    { id: "shipped", label: "Shipped" },
    { id: "delivered", label: "Delivered" },
    { id: "cancelled", label: "Cancelled" },
  ];

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#292D22]">
              My Orders
            </h1>
            <p className="text-xs text-[#77796D] mt-1">
              Track, inspect, and manage your recent purchases and receipts.
            </p>
          </div>

          <Link
            href="/products"
            className="px-4 py-2 rounded-xl bg-white hover:bg-[#F7F5EC] border border-[#EAE6D8] text-[#292D22] text-xs font-semibold self-start sm:self-auto transition-colors inline-flex items-center gap-1.5"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#606B45]" /> Explore Store
          </Link>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all border ${
                activeTab === tab.id
                  ? "bg-[#606B45] text-white border-[#606B45] shadow-2xs"
                  : "bg-white text-[#77796D] border-[#EAE6D8] hover:border-[#858E69]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Orders Listing */}
        {loading ? (
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-12 text-center">
            <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-[#77796D]">Fetching your orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-12 text-center max-w-lg mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-[#F7F5EC] border border-[#EAE6D8] text-[#858E69] flex items-center justify-center mx-auto mb-4">
              <Package className="w-8 h-8 stroke-[1.5]" />
            </div>
            <h2 className="text-base font-semibold text-[#292D22] mb-1">
              No orders found
            </h2>
            <p className="text-xs text-[#77796D] mb-6 max-w-xs mx-auto">
              {activeTab === "all"
                ? "You haven't placed any orders yet. Discover our latest collection to get started."
                : `No orders matching status "${activeTab}".`}
            </p>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#606B45] hover:bg-[#414B30] text-white text-xs font-semibold transition-colors shadow-xs"
            >
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const statusCfg = STATUS_CONFIG[order.orderStatus] || STATUS_CONFIG.pending;
              const StatusIcon = statusCfg.icon;
              const orderDate = new Date(order.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              });

              return (
                <div
                  key={order._id}
                  className="bg-white rounded-3xl border border-[#EAE6D8] p-5 sm:p-6 shadow-xs hover:border-[#858E69] transition-all space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F7F5EC]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center text-[#606B45]">
                        <Package className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#292D22]">
                            {order.orderNumber}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#77796D] flex items-center gap-1.5 mt-0.5">
                          <Calendar className="w-3 h-3" /> Placed on {orderDate}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${statusCfg.bg}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusCfg.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-2 overflow-x-auto py-1">
                      {order.items?.slice(0, 4).map((item, idx) => (
                        <div
                          key={idx}
                          className="relative w-14 h-14 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0"
                          title={`${item.name} (Qty: ${item.quantity})`}
                        >
                          {item.image ? (
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#77796D]">
                              <ShoppingBag className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                      ))}
                      {order.items?.length > 4 && (
                        <div className="w-14 h-14 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center text-xs font-semibold text-[#77796D] shrink-0">
                          +{order.items.length - 4}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-5">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] uppercase tracking-wider text-[#77796D] block font-medium">
                          Total Amount
                        </span>
                        <span className="text-base font-bold text-[#292D22] font-heading">
                          ${order.totalAmount?.toFixed(2)}
                        </span>
                      </div>

                      <Link
                        href={`/orders/${order._id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F7F5EC] hover:bg-[#606B45] text-[#292D22] hover:text-white border border-[#EAE6D8] hover:border-[#606B45] text-xs font-semibold transition-all group"
                      >
                        View Order
                        <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
