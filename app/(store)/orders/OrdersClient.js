"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Package,
  Calendar,
  ChevronRight,
  ShoppingBag,
  Clock,
  CheckCircle2,
  Truck,
  AlertCircle,
  XCircle,
  MessageSquare,
  Edit3,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getOrderStatusMeta } from "@/lib/order-status";
import { Badge, Button, Card, Pagination, Tabs } from "@/components/ui";
import { Container } from "@/components/layout";
import { EmptyState, LoadingState } from "@/components/feedback";
import StarRating from "@/components/reviews/StarRating";
import ReviewFormModal from "@/components/reviews/ReviewFormModal";

const STATUS_ICON_MAP = {
  pending: Clock,
  confirmed: CheckCircle2,
  processing: Package,
  shipped: Truck,
  delivered: CheckCircle2,
  cancelled: XCircle,
  returned: AlertCircle,
};

const ORDER_TABS = [
  { id: "all", label: "All Orders" },
  { id: "confirmed", label: "Confirmed" },
  { id: "processing", label: "Processing" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
  { id: "cancelled", label: "Cancelled" },
];

export default function OrdersClient() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, authFetch } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [reviewModalTarget, setReviewModalTarget] = useState(null);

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

  const handleReviewSuccess = (savedReview) => {
    const productId = savedReview?.productId || reviewModalTarget?.productId;
    if (!productId) return;

    setOrders((prevOrders) =>
      prevOrders.map((order) => ({
        ...order,
        items: (order.items || []).map((item) =>
          item.product === productId && item.canReview
            ? { ...item, existingReview: savedReview }
            : item,
        ),
      })),
    );
  };

  if (authLoading || (!isAuthenticated && loading)) {
    return (
      <LoadingState
        message="Loading your orders..."
        className="min-h-[75vh] bg-[#F7F5EC]"
      />
    );
  }

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-8 sm:py-10">
      <Container size="md" className="space-y-6">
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

          <Button
            href="/products"
            variant="outline"
            size="sm"
            leftIcon={<ShoppingBag className="w-3.5 h-3.5 text-[#606B45]" />}
            className="self-start sm:self-auto"
          >
            Explore Store
          </Button>
        </div>

        {/* Filter Tabs */}
        <Tabs
          items={ORDER_TABS}
          value={activeTab}
          onChange={(tabId) => {
            setActiveTab(tabId);
            setPage(1);
          }}
          className="pb-2"
        />

        {/* Orders Listing */}
        {loading ? (
          <Card radius="xl" padding="lg">
            <LoadingState message="Fetching your orders..." className="min-h-[220px] py-8" />
          </Card>
        ) : orders.length === 0 ? (
          <EmptyState
            className="max-w-lg mx-auto"
            icon={<Package className="w-8 h-8 stroke-[1.5]" />}
            title="No orders found"
            description={
              activeTab === "all"
                ? "You haven't placed any orders yet. Discover our latest collection to get started."
                : `No orders matching status "${activeTab}".`
            }
            action={
              <Button href="/products" size="md">
                Start Shopping
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const statusMeta = getOrderStatusMeta(order.orderStatus);
              const StatusIcon = STATUS_ICON_MAP[order.orderStatus] || Clock;
              const orderDate = new Date(order.createdAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              });

              return (
                <Card
                  key={order._id}
                  variant="interactive"
                  radius="xl"
                  padding="md"
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F7F5EC]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center text-[#606B45]">
                        <Package className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-mono text-xs font-bold text-[#292D22]">
                          {order.orderNumber}
                        </span>
                        <p className="text-[11px] text-[#77796D] flex items-center gap-1.5 mt-0.5">
                          <Calendar className="w-3 h-3" /> Placed on {orderDate}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant={statusMeta.variant}
                      size="md"
                      icon={<StatusIcon className="w-3 h-3" />}
                    >
                      {statusMeta.label}
                    </Badge>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-2 overflow-x-auto py-1">
                      {order.items?.slice(0, 4).map((item, idx) => (
                        <div
                          key={idx}
                          className="relative w-14 aspect-[4/5] rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0"
                          title={`${item.name} (Qty: ${item.quantity})`}
                        >
                          {item.image ? (
                            <Image
                              src={item.image}
                              alt={item.name}
                              fill
                              sizes="56px"
                              className="object-cover"
                              unoptimized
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

                      <Button
                        href={`/orders/${order._id}`}
                        variant="subtle"
                        size="sm"
                        rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                        className="hover:bg-[#606B45] hover:text-white hover:border-[#606B45]"
                      >
                        View Order
                      </Button>
                    </div>
                  </div>

                  {order.canReviewOrder && (() => {
                    const seenProducts = new Set();
                    const reviewableItems = [];
                    for (const item of order.items || []) {
                      if (!item.canReview || !item.product || seenProducts.has(item.product)) {
                        continue;
                      }
                      seenProducts.add(item.product);
                      reviewableItems.push(item);
                    }
                    if (reviewableItems.length === 0) return null;

                    return (
                      <div className="pt-3 border-t border-[#F7F5EC] space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#606B45]">
                          Product Reviews
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {reviewableItems.map((item) => (
                            <div
                              key={item.product}
                              className="flex items-center justify-between gap-2.5 rounded-xl border border-[#EAE6D8] bg-[#F7F5EC]/60 px-3 py-2"
                            >
                              <div className="min-w-0">
                                <Link
                                  href={`/products/${item.product}`}
                                  className="block truncate text-xs font-semibold text-[#292D22] hover:text-[#606B45]"
                                >
                                  {item.name}
                                </Link>
                                {item.existingReview && (
                                  <div className="mt-0.5">
                                    <StarRating
                                      value={item.existingReview.rating}
                                      size="xs"
                                      showValue
                                    />
                                  </div>
                                )}
                              </div>

                              {item.existingReview ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  onClick={() =>
                                    setReviewModalTarget({
                                      productId: item.product,
                                      productName: item.name,
                                      existingReview: item.existingReview,
                                    })
                                  }
                                  leftIcon={<Edit3 className="w-3 h-3" />}
                                >
                                  Edit Review
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="xs"
                                  onClick={() =>
                                    setReviewModalTarget({
                                      productId: item.product,
                                      productName: item.name,
                                      existingReview: null,
                                    })
                                  }
                                  leftIcon={<MessageSquare className="w-3 h-3" />}
                                >
                                  Write a Review
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </Card>
              );
            })}

            {pagination.pages > 1 && (
              <Card padding="none" className="overflow-hidden">
                <Pagination
                  page={page}
                  totalPages={pagination.pages}
                  totalItems={pagination.total}
                  itemLabel="orders"
                  onPageChange={setPage}
                />
              </Card>
            )}
          </div>
        )}
      </Container>

      <ReviewFormModal
        isOpen={Boolean(reviewModalTarget)}
        onClose={() => setReviewModalTarget(null)}
        productId={reviewModalTarget?.productId}
        productName={reviewModalTarget?.productName}
        existingReview={reviewModalTarget?.existingReview || null}
        onSuccess={handleReviewSuccess}
      />
    </div>
  );
}
