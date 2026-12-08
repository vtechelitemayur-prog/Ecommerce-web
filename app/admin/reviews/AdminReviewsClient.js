"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  MessageSquarePlus,
  MoreHorizontal,
  Package,
  RefreshCw,
  ShieldCheck,
  Star,
  Store,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { formatOrderDate } from "@/lib/order-status";
import {
  Avatar,
  Badge,
  Button,
  Card,
  DropdownMenu,
  FilterSelect,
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
import StarRating from "@/components/reviews/StarRating";
import ReviewSectionTabs from "@/components/admin/reviews/ReviewSectionTabs";
import ReviewDetailModal from "@/components/admin/reviews/ReviewDetailModal";

const RATING_FILTER_OPTIONS = [
  { value: "all", label: "All Ratings" },
  { value: "5", label: "5 Stars" },
  { value: "4", label: "4 Stars" },
  { value: "3", label: "3 Stars" },
  { value: "2", label: "2 Stars" },
  { value: "1", label: "1 Star" },
];

const VERIFIED_FILTER_OPTIONS = [
  { value: "all", label: "All Purchases" },
  { value: "true", label: "Verified Purchase" },
  { value: "false", label: "Non-Verified" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "highest", label: "Highest Rating" },
  { value: "lowest", label: "Lowest Rating" },
  { value: "helpful", label: "Most Helpful" },
];

export default function AdminReviewsClient() {
  const { authFetch, hasPermission, user, isLoading: authLoading } = useAuth();
  const { showToast } = useCart();
  const authFetchRef = useRef(authFetch);
  authFetchRef.current = authFetch;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const userId = user?.id || null;

  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  const [replyFilter, setReplyFilter] = useState("all");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [verifiedFilter, setVerifiedFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  const [detailReview, setDetailReview] = useState(null);
  const [detailStartReply, setDetailStartReply] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [mutatingId, setMutatingId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const requestSeqRef = useRef(0);

  const canReply = hasPermission("reviews.reply");
  const canDelete = hasPermission("reviews.delete");

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next === debouncedSearch) return;
      requestSeqRef.current += 1;
      setDebouncedSearch(next);
      setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
    }, 250);
    return () => clearTimeout(timer);
  }, [debouncedSearch, searchInput]);

  const fetchReviews = useCallback(
    async (options = {}) => {
      if (authLoading || !userId) return;
      const silent = options?.silent === true;
      const seq = ++requestSeqRef.current;
      if (!silent) setLoading(true);
      setFetchError("");

      try {
        const params = new URLSearchParams({
          page: String(pagination.page),
          limit: String(pagination.limit),
          replyStatus: replyFilter,
          rating: ratingFilter,
          verified: verifiedFilter,
          sort,
        });
        if (debouncedSearch) params.set("search", debouncedSearch);

        const res = await authFetchRef.current(
          `/api/admin/reviews?${params.toString()}`,
        );
        const data = await res.json();
        if (seq !== requestSeqRef.current) return;

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load reviews");
        }

        setReviews(data.reviews || []);
        if (data.stats) setStats(data.stats);
        if (data.pagination) {
          const nextTotalPages = Math.max(1, data.pagination.totalPages || 1);
          setPagination({
            ...data.pagination,
            totalPages: nextTotalPages,
            page: Math.min(data.pagination.page || 1, nextTotalPages),
          });
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const message = err.message || "Could not load reviews";
        setFetchError(message);
        showToastRef.current(message, "error", "Error");
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [
      authLoading,
      debouncedSearch,
      pagination.limit,
      pagination.page,
      ratingFilter,
      replyFilter,
      sort,
      userId,
      verifiedFilter,
    ],
  );

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSaveReply = async (review, message) => {
    if (!canReply || mutatingId) return null;
    const reviewId = review.id || review._id;
    setMutatingId(reviewId);
    try {
      const res = await authFetch(`/api/admin/reviews/${reviewId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", message }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save store reply");
      }

      showToast("Store reply published", "success", "Reply Saved");
      if (detailReview?.id === reviewId && data.review) {
        setDetailReview(data.review);
      }
      await fetchReviews({ silent: true });
      return data.review || null;
    } catch (err) {
      showToast(err.message || "Could not save store reply", "error", "Error");
      return null;
    } finally {
      setMutatingId(null);
    }
  };

  const handleDeleteReply = async (review) => {
    if (!canReply || mutatingId) return null;
    const reviewId = review.id || review._id;
    setMutatingId(reviewId);
    try {
      const res = await authFetch(`/api/admin/reviews/${reviewId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete store reply");
      }

      showToast("Store reply deleted", "success", "Reply Removed");
      if (detailReview?.id === reviewId && data.review) {
        setDetailReview(data.review);
      }
      await fetchReviews({ silent: true });
      return data.review || null;
    } catch (err) {
      showToast(err.message || "Could not delete store reply", "error", "Error");
      return null;
    } finally {
      setMutatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canDelete || deleting) return;
    const targetId = deleteTarget.id || deleteTarget._id;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/admin/reviews/${targetId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete review");
      }

      showToast("Review permanently deleted", "success", "Deleted");
      setDeleteTarget(null);
      if (detailReview?.id === targetId) setDetailReview(null);
      await fetchReviews({ silent: true });
    } catch (err) {
      showToast(err.message || "Could not delete review", "error", "Error");
    } finally {
      setDeleting(false);
    }
  };

  const handleSearchClear = () => {
    if (debouncedSearch || pagination.page !== 1) {
      requestSeqRef.current += 1;
    }
    setSearchInput("");
    setDebouncedSearch("");
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  };

  const resetFilters = () => {
    requestSeqRef.current += 1;
    setReplyFilter("all");
    setRatingFilter("all");
    setVerifiedFilter("all");
    setSort("newest");
    setSearchInput("");
    setDebouncedSearch("");
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const hasFilters =
    replyFilter !== "all" ||
    ratingFilter !== "all" ||
    verifiedFilter !== "all" ||
    Boolean(searchInput.trim());

  const replyTabs = [
    { id: "all", label: "All Published", count: stats?.totalReviews },
    { id: "unreplied", label: "Awaiting Reply", count: stats?.unrepliedReviews },
    { id: "replied", label: "Store Replied", count: stats?.repliedReviews },
  ];

  const overviewCards = [
    {
      label: "Published Reviews",
      value: stats ? String(stats.totalReviews ?? 0) : "—",
      icon: MessageSquare,
      tone: "text-[#606B45] bg-[#F7F5EC]",
    },
    {
      label: "Store Replies",
      value: stats ? String(stats.repliedReviews ?? 0) : "—",
      icon: Store,
      tone: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Awaiting Reply",
      value: stats ? String(stats.unrepliedReviews ?? 0) : "—",
      icon: Clock,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: "Average Rating",
      value: stats ? `${Number(stats.averageRating || 0).toFixed(2)} ★` : "—",
      icon: Star,
      tone: "text-[#606B45] bg-[#F7F5EC]",
    },
    {
      label: "Verified Purchases",
      value: stats ? String(stats.verifiedPurchaseReviews ?? 0) : "—",
      icon: ShieldCheck,
      tone: "text-blue-700 bg-blue-50",
    },
    {
      label: "Submitted Today",
      value: stats ? String(stats.reviewsToday ?? 0) : "—",
      icon: Calendar,
      tone: "text-[#414B30] bg-[#F7F5EC]",
    },
    {
      label: "Submitted This Month",
      value: stats ? String(stats.reviewsThisMonth ?? 0) : "—",
      icon: CalendarDays,
      tone: "text-[#414B30] bg-[#F7F5EC]",
    },
  ];

  const buildRowActions = (review) => {
    const isBusy = mutatingId === review.id;
    const hasReply = Boolean(review.adminReply?.message);
    const items = [
      {
        label: "View Details",
        icon: <Eye className="w-3.5 h-3.5" />,
        onClick: () => {
          setDetailStartReply(false);
          setDetailReview(review);
        },
      },
    ];

    if (canReply) {
      items.push({
        label: hasReply ? "Edit Store Reply" : "Reply to Review",
        disabled: isBusy,
        icon: <MessageSquarePlus className="w-3.5 h-3.5" />,
        onClick: () => {
          setDetailStartReply(true);
          setDetailReview(review);
        },
      });
    }

    if (canDelete) {
      items.push({ type: "divider" });
      items.push({
        label: "Delete Permanently",
        variant: "danger",
        disabled: isBusy,
        icon: <Trash2 className="w-3.5 h-3.5" />,
        onClick: () => setDeleteTarget(review),
      });
    }

    return items;
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[#77796D]">
          View published customer reviews, respond as Mayur Poshak, and remove spam feedback.
        </p>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => fetchReviews()}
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

      <ReviewSectionTabs />

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {overviewCards.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} padding="sm" className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#77796D] truncate">{label}</p>
              <p className="text-xl sm:text-2xl font-bold text-[#292D22] font-heading mt-1 truncate">
                {value}
              </p>
            </div>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-[#EAE6D8]/80 ${tone}`}
            >
              <Icon className="w-4 h-4" />
            </div>
          </Card>
        ))}
      </div>

      {/* Tabs, Search & Reviews Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-4 pt-3.5 pb-3 border-b border-[#EAE6D8] bg-[#F7F5EC]/35">
          <Tabs
            items={replyTabs}
            value={replyFilter}
            variant="admin"
            onChange={(nextReplyFilter) => {
              setReplyFilter(nextReplyFilter);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          />
        </div>

        <div className="p-4 border-b border-[#EAE6D8] flex flex-col lg:flex-row gap-3">
          <SearchInput
            size="sm"
            wrapperClassName="flex-1"
            placeholder="Search by customer, email, product, SKU, order #, or title..."
            value={searchInput}
            loading={
              Boolean(searchInput.trim()) &&
              (loading || searchInput.trim() !== debouncedSearch)
            }
            onChange={(e) => setSearchInput(e.target.value)}
            onClear={handleSearchClear}
          />

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <FilterSelect
              id="admin-review-rating-filter"
              ariaLabel="Filter by star rating"
              value={ratingFilter}
              options={RATING_FILTER_OPTIONS}
              minMenuWidth={150}
              className="w-full sm:!w-36"
              onValueChange={(value) => {
                setRatingFilter(value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
            />

            <FilterSelect
              id="admin-review-verified-filter"
              ariaLabel="Filter by verified purchase"
              value={verifiedFilter}
              options={VERIFIED_FILTER_OPTIONS}
              minMenuWidth={170}
              className="w-full sm:!w-40"
              onValueChange={(value) => {
                setVerifiedFilter(value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
            />

            <FilterSelect
              id="admin-review-sort"
              ariaLabel="Sort reviews"
              value={sort}
              options={SORT_OPTIONS}
              minMenuWidth={165}
              className="w-full sm:!w-40"
              onValueChange={(value) => {
                setSort(value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
            />
          </div>
        </div>

        {loading && reviews.length === 0 ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : fetchError && reviews.length === 0 ? (
          <div className="p-8">
            <ErrorState
              centered={false}
              title="Could not load reviews"
              description={fetchError}
              action={
                <Button size="sm" onClick={() => fetchReviews()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : reviews.length === 0 ? (
          <EmptyState
            bordered={false}
            icon={<MessageSquare className="w-6 h-6" />}
            title="No reviews found"
            description={
              hasFilters
                ? "Try clearing your search or filter selections."
                : "Customer reviews will appear here as shoppers submit feedback."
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
                    <TableHead>Customer</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Rating & Title</TableHead>
                    <TableHead>Store Reply</TableHead>
                    <TableHead>Purchase</TableHead>
                    <TableHead>Helpful</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reviews.map((review) => {
                    const hasReply = Boolean(review.adminReply?.message);

                    return (
                      <TableRow key={review.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5 min-w-0 max-w-[180px]">
                            <Avatar
                              name={review.customer?.name || "C"}
                              size="sm"
                              tone="subtle"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-[#292D22] truncate">
                                {review.customer?.name || "Deleted Customer"}
                              </p>
                              <p className="text-[11px] text-[#77796D] truncate">
                                {review.customer?.email || "—"}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-2.5 min-w-0 max-w-[200px]">
                            <div className="relative w-9 aspect-[4/5] rounded-lg overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                              {review.product?.image ? (
                                <Image
                                  src={review.product.image}
                                  alt={review.product.name}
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
                            <span className="font-medium text-[#292D22] truncate">
                              {review.product?.name || "Deleted Product"}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="max-w-[220px]">
                          <div className="space-y-1">
                            <StarRating value={review.rating} size="xs" />
                            <button
                              type="button"
                              onClick={() => {
                                setDetailStartReply(false);
                                setDetailReview(review);
                              }}
                              className="block max-w-[210px] truncate text-left font-medium text-[#292D22] hover:text-[#606B45] hover:underline cursor-pointer"
                            >
                              {review.title}
                            </button>
                          </div>
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          {hasReply ? (
                            <Badge variant="success" size="xs">
                              Replied
                            </Badge>
                          ) : (
                            <Badge variant="neutral" size="xs">
                              No Reply
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          {review.isVerifiedPurchase ? (
                            <Badge
                              variant="success"
                              size="xs"
                              icon={<CheckCircle2 className="w-3 h-3" />}
                            >
                              Verified
                            </Badge>
                          ) : (
                            <Badge variant="neutral" size="xs">
                              Unverified
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-xs text-[#414B30] font-medium">
                            <ThumbsUp className="w-3 h-3 text-[#606B45]" />
                            {review.helpfulCount || 0}
                          </span>
                        </TableCell>

                        <TableCell className="whitespace-nowrap text-xs text-[#77796D]">
                          {formatOrderDate(review.createdAt)}
                        </TableCell>

                        <TableCell className="whitespace-nowrap text-right">
                          <DropdownMenu
                            items={buildRowActions(review)}
                            trigger={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={mutatingId === review.id}
                                aria-label={`Actions for review by ${review.customer?.name || "customer"}`}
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

            {/* Mobile Cards */}
            <div
              className={`md:hidden divide-y divide-[#EAE6D8] transition-opacity duration-150 ${
                loading ? "opacity-60 pointer-events-none" : ""
              }`}
            >
              {reviews.map((review) => {
                const hasReply = Boolean(review.adminReply?.message);
                return (
                  <div key={review.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-xs text-[#292D22] truncate">
                          {review.customer?.name || "Deleted Customer"} ·{" "}
                          <span className="font-normal text-[#77796D]">
                            {review.product?.name || "Deleted Product"}
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailStartReply(false);
                            setDetailReview(review);
                          }}
                          className="mt-1 text-left font-semibold text-sm text-[#292D22] hover:text-[#606B45] line-clamp-1"
                        >
                          {review.title}
                        </button>
                      </div>

                      <DropdownMenu
                        items={buildRowActions(review)}
                        trigger={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Review actions"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        }
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StarRating value={review.rating} size="xs" />
                      {hasReply ? (
                        <Badge variant="success" size="xs">
                          Replied
                        </Badge>
                      ) : (
                        <Badge variant="neutral" size="xs">
                          No Reply
                        </Badge>
                      )}
                      {review.isVerifiedPurchase && (
                        <Badge variant="success" size="xs">
                          Verified
                        </Badge>
                      )}
                      <span className="text-[11px] text-[#77796D] ml-auto">
                        {formatOrderDate(review.createdAt)}
                      </span>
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
              itemLabel="reviews"
              disabled={loading}
              onPageChange={(nextPage) =>
                setPagination((prev) => ({ ...prev, page: nextPage }))
              }
            />
          </>
        )}
      </Card>

      {/* Review Details & Store Reply Modal */}
      <ReviewDetailModal
        review={detailReview}
        isOpen={Boolean(detailReview)}
        onClose={() => {
          setDetailReview(null);
          setDetailStartReply(false);
        }}
        canReply={canReply}
        canDelete={canDelete}
        initialReplying={detailStartReply}
        savingReply={mutatingId === detailReview?.id}
        onSaveReply={handleSaveReply}
        onDeleteReply={handleDeleteReply}
        onRequestDelete={(target) => setDeleteTarget(target)}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        variant="danger"
        title="Permanently Delete Review?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? Product ratings will be recalculated and any uploaded images removed.`
            : ""
        }
        confirmLabel="Delete Review"
      />
    </div>
  );
}
