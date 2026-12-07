"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Edit3,
  MessageSquare,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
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

const STATUS_META = {
  pending: {
    label: "Pending Review",
    variant: "warning",
    icon: Clock,
  },
  approved: {
    label: "Published",
    variant: "success",
    icon: CheckCircle2,
  },
  rejected: {
    label: "Not Approved",
    variant: "danger",
    icon: XCircle,
  },
};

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
  const ownStatusMeta = ownReview ? STATUS_META[ownReview.status] : null;
  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(
    `/products/${product.slug || productId}#customer-reviews`,
  )}`;

  return (
    <section id="customer-reviews" className="mt-12 sm:mt-16 scroll-mt-24">
      <Card radius="xl" padding="lg" className="shadow-sm space-y-8">
        {/* Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EAE6D8] pb-5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#606B45]">
              Customer Feedback
            </span>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#292D22] font-heading mt-0.5">
              Reviews & Ratings
            </h2>
          </div>

          {isAuthenticated ? (
            ownReview ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEditingReview(ownReview);
                    setFormOpen(true);
                  }}
                  leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                >
                  Edit Your Review
                </Button>
                <Button
                  type="button"
                  variant="danger-outline"
                  size="sm"
                  onClick={() => setDeleteTarget(ownReview)}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  Delete
                </Button>
              </div>
            ) : (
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

        {/* Own Review Status Banner */}
        {isAuthenticated && ownReview && ownReview.status !== "approved" && (
          <Alert
            variant={ownReview.status === "rejected" ? "error" : "warning"}
            title={
              ownReview.status === "rejected"
                ? "Your review was not approved"
                : "Your review is pending moderation"
            }
          >
            <p>
              <strong>{ownReview.title}</strong> ({ownReview.rating}★)
              {ownReview.status === "rejected" && ownReview.rejectionReason
                ? ` — Reason: ${ownReview.rejectionReason}`
                : " — It will appear publicly once approved by an administrator."}
            </p>
          </Alert>
        )}

        {/* Amazon / Flipkart-style Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Rating Summary & Star Breakdown */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            <div className="p-5 rounded-2xl bg-[#F7F5EC]/80 border border-[#EAE6D8] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-heading text-4xl font-bold text-[#292D22]">
                      {summary.averageRating.toFixed(1)}
                    </span>
                    <span className="text-xs text-[#77796D]">/ 5</span>
                  </div>
                  <div className="mt-1">
                    <StarRating value={summary.averageRating} size="md" />
                  </div>
                  <p className="text-xs text-[#77796D] mt-1.5">
                    Based on{" "}
                    <strong className="text-[#292D22]">
                      {summary.totalReviews}
                    </strong>{" "}
                    approved review{summary.totalReviews === 1 ? "" : "s"}
                  </p>
                </div>

                {starFilter && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      setStarFilter(null);
                      setPage(1);
                    }}
                  >
                    Clear {starFilter}★
                  </Button>
                )}
              </div>

              {/* 5 to 1 Distribution Bars */}
              <div className="space-y-2.5 pt-2 border-t border-[#EAE6D8]">
                {summary.distribution.map((row) => {
                  const selected = starFilter === row.stars;
                  return (
                    <button
                      key={row.stars}
                      type="button"
                      onClick={() => {
                        setStarFilter((curr) =>
                          curr === row.stars ? null : row.stars,
                        );
                        setPage(1);
                      }}
                      className={`w-full flex items-center gap-2.5 text-xs rounded-lg px-1.5 py-1 transition-colors cursor-pointer ${
                        selected
                          ? "bg-white ring-1 ring-[#606B45]"
                          : "hover:bg-white/70"
                      }`}
                    >
                      <span className="w-9 text-left font-medium text-[#292D22] shrink-0">
                        {row.stars} ★
                      </span>
                      <Progress
                        value={row.percentage}
                        max={100}
                        label={`${row.stars} star reviews`}
                        className="flex-1 h-2"
                      />
                      <span className="w-12 text-right text-[11px] text-[#77796D] shrink-0">
                        {row.percentage}% ({row.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {isAuthenticated && (
              <div className="p-4 rounded-2xl border border-[#EAE6D8] bg-white text-xs text-[#77796D] space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#292D22]">
                  <ShieldCheck className="w-4 h-4 text-[#606B45]" />
                  <span>
                    {viewer.isVerifiedPurchaser
                      ? "Verified Buyer Eligible"
                      : ownReview?.isVerifiedPurchase
                        ? "Verified Purchase Confirmed"
                        : "Purchase Verification"}
                  </span>
                </div>
                <p className="leading-relaxed">
                  {viewer.isVerifiedPurchaser || ownReview?.isVerifiedPurchase
                    ? "Your delivered order qualifies your review for the Verified Purchase badge."
                    : "Customers with a delivered order for this item automatically receive a Verified Purchase badge."}
                </p>
                {ownReview && ownStatusMeta && (
                  <div className="pt-1 flex items-center gap-2">
                    <span>Your review:</span>
                    <Badge variant={ownStatusMeta.variant} size="xs">
                      {ownStatusMeta.label}
                    </Badge>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Controls & Reviews Feed */}
          <div className="lg:col-span-8 space-y-5">
            {/* Filter & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EAE6D8]">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant={starFilter === null ? "primary" : "outline"}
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
                    variant={starFilter === star ? "primary" : "outline"}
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
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-32 w-full rounded-2xl" />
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
                className={`space-y-4 transition-opacity duration-150 ${
                  loading ? "opacity-60 pointer-events-none" : ""
                }`}
              >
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
                      className="rounded-2xl border border-[#EAE6D8] bg-[#FAF9F5]/60 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar
                            name={review.customerName}
                            size="sm"
                            tone="subtle"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#292D22] truncate">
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
                                <Badge variant="olive" size="xs">
                                  Your Review
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <StarRating value={review.rating} size="xs" />
                              <span className="text-[11px] text-[#77796D]">
                                {formattedDate}
                              </span>
                            </div>
                          </div>
                        </div>

                        {review.isOwner && (
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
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
                              className="text-red-600 hover:bg-red-50"
                              onClick={() => setDeleteTarget(review)}
                              leftIcon={<Trash2 className="w-3 h-3" />}
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold text-[#292D22]">
                          {review.title}
                        </h4>
                        <p className="mt-1 text-xs sm:text-sm text-[#4A4E40] leading-relaxed whitespace-pre-line">
                          {review.description}
                        </p>
                      </div>

                      {Array.isArray(review.images) && review.images.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {review.images.map((img, idx) => (
                            <button
                              key={`${img.publicId || img.url}-${idx}`}
                              type="button"
                              onClick={() => setLightboxImage(img)}
                              className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-[#EAE6D8] bg-white hover:border-[#606B45] transition-colors cursor-pointer"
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

                      <div className="pt-2 border-t border-[#EAE6D8]/70 flex items-center justify-between gap-3">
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
                                review.hasVotedByMe ? "fill-[#606B45] text-[#606B45]" : ""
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

                {pagination.totalPages > 1 && (
                  <Pagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    totalItems={pagination.total}
                    pageSize={pagination.limit}
                    itemLabel="reviews"
                    disabled={loading}
                    onPageChange={setPage}
                    className="rounded-2xl border border-[#EAE6D8]"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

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
