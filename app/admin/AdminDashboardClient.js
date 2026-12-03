"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  DollarSign,
  ShoppingBag,
  Package,
  Clock,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { formatOrderCurrency, getOrderStatusMeta } from "@/lib/order-status";
import {
  Alert,
  Badge,
  Button,
  Card,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { EmptyState } from "@/components/feedback";

export default function AdminDashboardClient() {
  const { user, authFetch, hasPermission } = useAuth();
  const canViewOrders = hasPermission("orders.view");
  const canViewProducts = hasPermission("products.view");
  const canCreateProducts = hasPermission("products.create");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    pendingOrders: 0,
    deliveredOrders: 0,
    totalProducts: 0,
  });
  const [recentOrders, setRecentOrders] = useState([]);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      let ordersData = null;
      let productsData = null;
      const [ordersResponse, productsResponse] = await Promise.all([
        canViewOrders
          ? authFetch("/api/admin/orders?limit=5&sort=newest&includeStats=true")
          : null,
        canViewProducts
          ? authFetch("/api/products?limit=1&includeCounts=false")
          : null,
      ]);
      const [ordersResult, productsResult] = await Promise.all([
        ordersResponse
          ? ordersResponse.json().then((data) => ({
              response: ordersResponse,
              data,
            }))
          : null,
        productsResponse
          ? productsResponse.json().then((data) => ({
              response: productsResponse,
              data,
            }))
          : null,
      ]);

      if (
        ordersResult &&
        (!ordersResult.response.ok || !ordersResult.data.success)
      ) {
        throw new Error(
          ordersResult.data.error || "Could not load dashboard orders",
        );
      }
      if (
        productsResult &&
        (!productsResult.response.ok || !productsResult.data.success)
      ) {
        throw new Error(
          productsResult.data.error || "Could not load dashboard products",
        );
      }
      ordersData = ordersResult?.data || null;
      productsData = productsResult?.data || null;

      setStats({
        totalOrders:
          ordersData?.stats?.totalOrders ??
          ordersData?.pagination?.total ??
          0,
        totalRevenue: ordersData?.stats?.totalRevenue ?? 0,
        pendingOrders: ordersData?.stats?.pendingOrders ?? 0,
        deliveredOrders: ordersData?.stats?.deliveredOrders ?? 0,
        totalProducts:
          productsData?.pagination?.total ?? productsData?.total ?? 0,
      });
      setRecentOrders(ordersData?.orders || []);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
      setError(err.message || "Could not load dashboard metrics");
    } finally {
      setLoading(false);
    }
  }, [authFetch, canViewOrders, canViewProducts]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const summaryCards = [
    ...(canViewOrders
      ? [
          {
            label: "Total Paid Revenue",
            value: formatOrderCurrency(stats.totalRevenue, "usd"),
            icon: DollarSign,
          },
          {
            label: "Total Orders",
            value: stats.totalOrders,
            icon: ShoppingBag,
          },
          {
            label: "Pending Orders",
            value: stats.pendingOrders,
            icon: Clock,
          },
        ]
      : []),
    ...(canViewProducts
      ? [
          {
            label: "Catalog Products",
            value: stats.totalProducts,
            icon: Package,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {error && (
        <Alert
          variant="error"
          action={
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={fetchDashboardData}
            >
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#414B30] to-[#606B45] text-white rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-medium tracking-wide mb-3">
            <ShieldCheck className="w-3.5 h-3.5 text-[#EAE6D8]" />
            <span>Mayur Poshak</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-white mb-2">
            Welcome back, {user?.name || "Administrator"}
          </h2>
          <p className="text-xs sm:text-sm text-stone-200 leading-relaxed">
            Here is your live store summary. Monitor pending customer orders,
            review catalog status, and manage day-to-day operations.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3 relative z-10">
          {canViewOrders && (
            <Button
              href="/admin/orders"
              variant="white"
              size="sm"
              leftIcon={<ShoppingBag className="w-3.5 h-3.5" />}
            >
              Manage Orders
            </Button>
          )}
          {canCreateProducts && (
            <Button
              href="/admin/products/add"
              variant="ghost"
              size="sm"
              leftIcon={<PlusCircle className="w-3.5 h-3.5" />}
              className="bg-black/20 hover:bg-black/30 text-white border border-white/20"
            >
              Add New Product
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={fetchDashboardData}
            disabled={loading}
            className="text-white/85 hover:text-white bg-white/10 hover:bg-white/20 ml-auto"
            aria-label="Refresh dashboard data"
            title="Refresh dashboard data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {summaryCards.length > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {summaryCards.map(({ label, value, icon: Icon }) => (
            <Card key={label}>
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>{label}</span>
                <Icon className="h-4 w-4 text-[#606B45]" />
              </div>
              {loading ? (
                <Skeleton className="h-7 w-24 mt-3" />
              ) : (
                <p className="mt-3 text-xl font-bold text-[#292D22]">{value}</p>
              )}
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {canViewOrders ? (
          <Card padding="none" className="overflow-hidden lg:col-span-2">
            <div className="flex items-center justify-between border-b border-[#EAE6D8] p-5">
              <h2 className="flex items-center gap-2 text-sm font-heading font-semibold text-[#2C331E]">
                <ShoppingBag className="h-4 w-4 text-[#606B45]" />
                Recent Customer Orders
              </h2>
              <Link
                href="/admin/orders"
                className="flex items-center gap-1 text-xs font-semibold text-[#606B45] hover:underline"
              >
                View All <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {loading ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-10 w-full" />
                ))}
              </div>
            ) : recentOrders.length === 0 ? (
              <EmptyState
                bordered={false}
                className="py-10"
                icon={<ShoppingBag className="w-5 h-5" />}
                title="No orders placed yet"
                description="Recent customer orders will appear here once checkout opens."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow interactive={false}>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOrders.map((order) => {
                    const status = getOrderStatusMeta(order.orderStatus);
                    return (
                      <TableRow key={order._id || order.id}>
                        <TableCell className="font-mono font-medium">
                          {order.orderNumber}
                        </TableCell>
                        <TableCell>
                          {order.shippingAddress?.fullName || "Guest"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={status.variant} size="xs">
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium text-[#292D22]">
                          {formatOrderCurrency(order.totalAmount, order.currency)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Link
                            href={`/admin/orders/${order._id || order.id}`}
                            className="font-medium text-[#606B45] hover:underline"
                          >
                            Details
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        ) : (
          <Card className="p-8 text-sm text-[#77796D] lg:col-span-2">
            Order summaries are hidden because your role does not include order
            viewing.
          </Card>
        )}

        {/* Quick Operations & Navigation */}
        <div className="space-y-6">
          <Card>
            <h2 className="text-sm font-heading font-semibold text-[#2C331E] mb-4 pb-2 border-b border-stone-100 flex items-center gap-2">
              <Package className="w-4 h-4 text-[#606B45]" />
              Quick Operations
            </h2>

            <div className="space-y-2.5 text-xs">
              {canCreateProducts && (
                <Link
                  href="/admin/products/add"
                  className="flex items-center justify-between p-3 rounded-xl bg-stone-50 hover:bg-[#F7F5EC] border border-stone-200 hover:border-[#606B45] text-stone-800 transition-all group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-[#606B45] text-white flex items-center justify-center">
                      <PlusCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-stone-900">
                        Add New Product
                      </p>
                      <p className="text-[11px] text-stone-500">
                        Create SKU, set inventory & pricing
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#606B45]" />
                </Link>
              )}

              {canViewOrders && (
                <Link
                  href="/admin/orders"
                  className="flex items-center justify-between p-3 rounded-xl bg-stone-50 hover:bg-[#F7F5EC] border border-stone-200 hover:border-[#606B45] text-stone-800 transition-all group"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-stone-900">
                        Process Orders
                      </p>
                      <p className="text-[11px] text-stone-500">
                        Fulfill, ship, or process refunds
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#606B45]" />
                </Link>
              )}
            </div>
          </Card>

          {/* System Security Notice Card */}
          <Card variant="subtle" padding="sm" className="text-xs text-stone-600">
            <div className="flex items-center gap-2 text-stone-900 font-semibold mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Role-Based Access Verified</span>
            </div>
            <p className="text-[11px] text-stone-500 leading-relaxed">
              Backend access is checked against your current role permissions on
              every protected request.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
