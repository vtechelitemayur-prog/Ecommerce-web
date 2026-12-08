"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Edit3,
  MessageSquare,
  ShieldCheck,
  Store,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  Avatar,
  Badge,
  Button,
  FilterSelect,
  Modal,
  Pagination,
  Progress,
  Skeleton,
} from "@/components/ui";
import { ConfirmDialog, EmptyState, ErrorState } from "@/components/feedback";
import StarRating from "./StarRating";
import ReviewFormModal from "./ReviewFormModal";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "highest", label: "Highest Rating" },
  { value: "lowest", label: "Lowest Rating" },
  { value: "helpful", label: "Most Helpful" },
];

export default function ProductReviewsSection({ product, onSummaryChange }) {
  const { user, isAuthenticated, isLoading: authLoading, authFetch } = useAuth();
  const { showToast } = useCart();

  const productId = product._id || product.id;
  const userId = user?.id || null;
  const authFetchRef = useRef(authFetch);
  authFetchRef.current = authFetch;
  const onSummaryChangeRef = useRef(onSummaryChange);
  onSummaryChangeRef.current = onSummaryChange;

  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({
    averageRating: Number(product.rating) || 0,
    totalReviews: Number(product.numReviews ?? product.reviews) || 0,
    distribution: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: 0,
      percentage: 0,
    })),
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  const [viewer, setViewer] = useState({
    isVerifiedPurchaser: false,
    canReview: false,
    myReview: null,
  });

  const [sort, setSort] = useState("newest");
  const [starFilter, setStarFilter] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [votingId, setVotingId] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const requestSeqRef = useRef(0);

  const fetchReviews = useCallback(
    async (signal) => {
      if (!productId || authLoading) return;
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "6",
          sort,
        });
        if (starFilter) params.set("rating", String(starFilter));

        const fetcher = isAuthenticated ? authFetchRef.current : fetch;
        const res = await fetcher(
          `/api/products/${encodeURIComponent(productId)}/reviews?${params.toString()}`,
          { cache: "no-store", ...(signal ? { signal } : {}) },
        );
        const data = await res.json();
        if (signal?.aborted || seq !== requestSeqRef.current) return;

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Could not load reviews");
        }

        setReviews(data.reviews || []);
        if (data.summary) {
          setSummary(data.summary);
          onSummaryChangeRef.current?.(data.summary);
        }
        if (data.pagination) setPagination(data.pagination);
        if (data.viewer) setViewer(data.viewer);
      } catch (err) {
        if (err?.name === "AbortError" || signal?.aborted || seq !== requestSeqRef.current) {
          return;
        }
        setError(err.message || "Could not load customer reviews");
      } finally {
        if (!signal?.aborted && seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [authLoading, isAuthenticated, userId, page, productId, sort, starFilter],
  );

  useEffect(() => {
    if (authLoading) return undefined;
    const controller = new AbortController();
    void fetchReviews(controller.signal);
    return () => controller.abort();
  }, [authLoading, fetchReviews]);

  const handleToggleHelpful = async (review) => {
    if (!isAuthenticated) {
      showToast("Please sign in to vote reviews as helpful.", "info", "Sign In Required");
      return;
    }
    if (review.isOwner || votingId === review.id) return;

    setVotingId(review.id);
    try {
      const res = await authFetch(`/api/reviews/${review.id}/helpful`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not update vote");
      }

      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id
            ? {
                ...item,
                hasVotedByMe: data.hasVoted,
                helpfulCount: data.helpfulCount,
              }
            : item,
        ),
      );
    } catch (err) {
      showToast(err.message || "Could not update helpful vote", "error", "Error");
    } finally {
      setVotingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/reviews/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete review");
      }

      showToast("Your review has been deleted", "success", "Review Deleted");
      setDeleteTarget(null);
      setPage(1);
      await fetchReviews();
    } catch (err) {
      showToast(err.message || "Could not delete review", "error", "Error");
    } finally {
      setDeleting(false);
    }
  };

  const ownReview = viewer?.myReview;
  const ownReviewIsVisible = reviews.some((review) => review.isOwner);
  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(
    `/products/${product.slug || productId}#customer-reviews`,
  )}`;

  return (
    <section
      id="customer-reviews"
      className="mt-12 space-y-6 scroll-mt-24 text-[#252820] sm:mt-16"
    >
        {/* Section Heading */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#EAE6D8] pb-4 sm:flex-row sm:items-center">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#606B45]">
              Reviews & Ratings
            </span>
            <h2 className="mt-0.5 font-heading text-xl font-semibold text-[#252820] sm:text-2xl">
              Customer Reviews
            </h2>
          </div>

          {isAuthenticated ? (
            ownReview ? null : viewer?.canReview ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditingReview(null);
                  setFormOpen(true);
                }}
                leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
              >
                Write a Review
              </Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#777777]">
                <span>Delivered purchase required to review</span>
                <Button
                  href="/orders"
                  variant="outline"
                  size="xs"
                  className="!rounded-full"
                >
                  My Orders
                </Button>
              </div>
            )
          ) : (
            <Button
              href={loginRedirectUrl}
              variant="outline"
              size="sm"
              leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
            >
              Sign In to Review
            </Button>
          )}
        </div>

        {isAuthenticated && ownReview && !ownReviewIsVisible && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE6D8] pb-4 text-xs">
            <span className="font-medium text-[#55584D]">
              Your review has been received.
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-[#737B4C]"
                onClick={() => {
                  setEditingReview(ownReview);
                  setFormOpen(true);
                }}
                leftIcon={<Edit3 className="h-3 w-3" />}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-red-600 hover:bg-red-50"
                onClick={() => setDeleteTarget(ownReview)}
                leftIcon={<Trash2 className="h-3 w-3" />}
              >
                Delete
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="border-b border-[#EAE6D8] pb-5 lg:col-span-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-heading text-3xl font-semibold text-[#252820] sm:text-4xl">
                      {summary.averageRating.toFixed(1)}
                    </span>
                    <span className="text-xs text-[#777777]">out of 5</span>
                  </div>
                  <div className="mt-1.5">
                    <StarRating value={summary.averageRating} size="sm" color="gold" />
                  </div>
                  <p className="mt-1.5 text-xs text-[#777777]">
                    <strong className="text-[#292D22]">
                      {summary.totalReviews}
                    </strong>{" "}
                    published review{summary.totalReviews === 1 ? "" : "s"}
                  </p>
                </div>

                {starFilter && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="!rounded-full"
                    onClick={() => {
                      setStarFilter(null);
                      setPage(1);
                    }}
                  >
                    Clear {starFilter}★
                  </Button>
                )}
              </div>

              <div className="space-y-1.5 border-t border-[#EAE6D8] pt-3">
                {summary.distribution.map((row) => {
                  const selected = starFilter === row.stars;
                  return (
                    <button
                      key={row.stars}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setStarFilter((curr) =>
                          curr === row.stars ? null : row.stars,
                        );
                        setPage(1);
                      }}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded px-1.5 py-1 text-xs transition-colors ${
                        selected
                          ? "bg-[#F8F7F2] text-[#737B4C]"
                          : "hover:bg-[#F8F7F2]"
                      }`}
                    >
                      <span className="w-9 shrink-0 text-left font-medium text-[#252820]">
                        {row.stars} ★
                      </span>
                      <Progress
                        value={row.percentage}
                        max={100}
                        label={`${row.stars} star reviews`}
                        className="flex-1 h-2"
                      />
                      <span className="w-12 shrink-0 text-right text-[11px] text-[#777777]">
                        {row.percentage}% ({row.count})
                      </span>
                    </button>
                  );
                })}
              </div>
              {isAuthenticated && (
                <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#777777]">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#737B4C]" />
                  <span>
                    {viewer.isVerifiedPurchaser || ownReview?.isVerifiedPurchase
                      ? "Your delivered order qualifies you to review this item with a Verified Purchase badge."
                      : "Reviews are unlocked automatically after an order containing this item is delivered."}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-col justify-between gap-3 border-b border-[#EAE6D8] pb-4 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className={`!h-7 !rounded-full !px-3 !text-[11px] ${
                    starFilter === null
                      ? "!border-[#737B4C] !bg-[#737B4C] !text-white"
                      : ""
                  }`}
                  onClick={() => {
                    setStarFilter(null);
                    setPage(1);
                  }}
                >
                  All Stars
                </Button>
                {[5, 4, 3, 2, 1].map((star) => (
                  <Button
                    key={star}
                    type="button"
                    size="xs"
                    variant="outline"
                    className={`!h-7 !rounded-full !px-3 !text-[11px] ${
                      starFilter === star
                        ? "!border-[#737B4C] !bg-[#737B4C] !text-white"
                        : ""
                    }`}
                    onClick={() => {
                      setStarFilter((curr) => (curr === star ? null : star));
                      setPage(1);
                    }}
                  >
                    {star} ★
                  </Button>
                ))}
              </div>

              <FilterSelect
                id="product-reviews-sort"
                ariaLabel="Sort customer reviews"
                value={sort}
                options={SORT_OPTIONS}
                minMenuWidth={170}
                className="sm:!w-44"
                onValueChange={(value) => {
                  setSort(value);
                  setPage(1);
                }}
              />
            </div>

            {loading && reviews.length === 0 ? (
              <div className="divide-y divide-[#EAE6D8] border-y border-[#EAE6D8]">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="space-y-3 py-5">
                    <Skeleton className="h-9 w-40 rounded-full" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-full" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <ErrorState
                centered={false}
                title="Could not load reviews"
                description={error}
                action={
                  <Button size="sm" variant="outline" onClick={() => fetchReviews()}>
                    Try again
                  </Button>
                }
              />
            ) : reviews.length === 0 ? (
              <EmptyState
                bordered={false}
                icon={<MessageSquare className="w-6 h-6" />}
                title={
                  starFilter
                    ? `No ${starFilter}-star reviews yet`
                    : "No customer reviews yet"
                }
                description={
                  starFilter
                    ? "Try clearing the star filter to read other customer reviews."
                    : "Be the first to share your thoughts on this piece."
                }
                action={
                  starFilter ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setStarFilter(null);
                        setPage(1);
                      }}
                    >
                      Show All Reviews
                    </Button>
                  ) : null
                }
              />
            ) : (
              <div
                className={`transition-opacity duration-150 ${
                  loading ? "opacity-60 pointer-events-none" : ""
                }`}
              >
                <div className="divide-y divide-[#EAE6D8] border-y border-[#EAE6D8]">
                {reviews.map((review) => {
                  const formattedDate = review.createdAt
                    ? new Date(review.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "";

                  return (
                    <article
                      key={review.id}
                      className="space-y-3 py-5 sm:py-6"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar
                            name={review.customerName}
                            size="sm"
                            tone="subtle"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[#252820]">
                                {review.customerName}
                              </span>
                              {review.isVerifiedPurchase && (
                                <Badge
                                  variant="success"
                                  size="xs"
                                  icon={<CheckCircle2 className="w-3 h-3" />}
                                >
                                  Verified Purchase
                                </Badge>
                              )}
                              {review.isOwner && (
                                <Badge variant="subtle" size="xs">
                                  Your Review
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        {review.isOwner && (
                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="!px-2 text-[#737B4C]"
                              onClick={() => {
                                setEditingReview(review);
                                setFormOpen(true);
                              }}
                              leftIcon={<Edit3 className="w-3 h-3" />}
                            >
                              Edit
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="!px-2 text-red-600 hover:bg-red-50"
                              onClick={() => setDeleteTarget(review)}
                              leftIcon={<Trash2 className="w-3 h-3" />}
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <StarRating
                            value={review.rating}
                            size="xs"
                            color="gold"
                          />
                          <span className="text-[11px] text-[#777777]">
                            {formattedDate}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-[#252820]">
                          {review.title}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-[#4A4E40] whitespace-pre-line sm:text-sm">
                          {review.description}
                        </p>
                      </div>

                      {Array.isArray(review.images) &&
                        review.images.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {review.images.map((img, idx) => (
                            <button
                              key={`${img.publicId || img.url}-${idx}`}
                              type="button"
                              onClick={() => setLightboxImage(img)}
                              className="relative h-16 w-16 cursor-pointer overflow-hidden rounded-lg border border-[#EAE6D8] bg-white transition-colors hover:border-[#737B4C] sm:h-20 sm:w-20"
                              aria-label={`View review image ${idx + 1}`}
                            >
                              <Image
                                src={img.url}
                                alt={img.alt || review.title}
                                fill
                                className="object-cover"
                                unoptimized
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      {review.adminReply?.message && (
                        <div className="ml-10 space-y-1.5 border-l-2 border-[#DDE2D0] py-1 pl-3 sm:ml-12 sm:pl-4">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#414B30]">
                              <Store className="h-3.5 w-3.5 text-[#737B4C]" />
                              Response from Mayur Poshak
                            </span>
                            {(review.adminReply.updatedAt ||
                              review.adminReply.repliedAt) && (
                              <span className="text-[11px] text-[#777777]">
                                {new Date(
                                  review.adminReply.updatedAt ||
                                    review.adminReply.repliedAt,
                                ).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })}
                                {review.adminReply.updatedAt ? " (Edited)" : ""}
                              </span>
                            )}
                          </div>
                          <p className="text-xs leading-relaxed text-[#4A4E40] whitespace-pre-line sm:text-sm">
                            {review.adminReply.message}
                          </p>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <Button
                          type="button"
                          variant={review.hasVotedByMe ? "subtle" : "outline"}
                          size="xs"
                          disabled={review.isOwner || votingId === review.id}
                          loading={votingId === review.id}
                          onClick={() => handleToggleHelpful(review)}
                          leftIcon={
                            <ThumbsUp
                              className={`w-3 h-3 ${
                                review.hasVotedByMe
                                  ? "fill-[#737B4C] text-[#737B4C]"
                                  : ""
                              }`}
                            />
                          }
                        >
                          {review.hasVotedByMe ? "Helpful" : "Mark Helpful"} (
                          {review.helpfulCount || 0})
                        </Button>

                        {!isAuthenticated && (
                          <Link
                            href={loginRedirectUrl}
                            className="text-[11px] text-[#77796D] hover:text-[#606B45] underline"
                          >
                            Sign in to vote
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
                </div>

                {pagination.totalPages > 1 && (
                  <Pagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    totalItems={pagination.total}
                    pageSize={pagination.limit}
                    itemLabel="reviews"
                    disabled={loading}
                    onPageChange={setPage}
                    className="mt-4"
                  />
                )}
              </div>
            )}
          </div>
        </div>

      {/* Write / Edit Review Modal */}
      <ReviewFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingReview(null);
        }}
        productId={productId}
        productName={product.name}
        existingReview={editingReview}
        onSuccess={() => {
          setEditingReview(null);
          setPage(1);
          fetchReviews();
        }}
      />

      {/* Delete Own Review Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        variant="danger"
        title="Delete your review?"
        description="This permanently removes your review and any uploaded review photos."
        confirmLabel="Delete Review"
      />

      {/* Image Lightbox Modal */}
      <Modal
        isOpen={Boolean(lightboxImage)}
        onClose={() => setLightboxImage(null)}
        title="Customer Photo"
        size="lg"
      >
        {lightboxImage && (
          <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#F7F5EC]">
            <Image
              src={lightboxImage.url}
              alt={lightboxImage.alt || "Customer review photo"}
              fill
              className="object-contain"
              unoptimized
            />
          </div>
        )}
      </Modal>
    </section>
  );
}
