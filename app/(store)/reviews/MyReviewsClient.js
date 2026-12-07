"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Edit3,
  MessageSquare,
  Package,
  RefreshCw,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  Alert,
  Badge,
  Button,
  Card,
  Pagination,
  Skeleton,
  Tabs,
} from "@/components/ui";
import { Container, PageHeader } from "@/components/layout";
import { ConfirmDialog, EmptyState, ErrorState } from "@/components/feedback";
import StarRating from "@/components/reviews/StarRating";
import ReviewFormModal from "@/components/reviews/ReviewFormModal";

const STATUS_TABS = [
  { id: "all", label: "All Reviews" },
  { id: "approved", label: "Published" },
  { id: "pending", label: "Pending" },
  { id: "rejected", label: "Needs Changes" },
];

const REVIEW_STATUS_BADGE = {
  approved: { label: "Published", variant: "success" },
  pending: { label: "Pending Review", variant: "warning" },
  rejected: { label: "Rejected", variant: "danger" },
};

export default function MyReviewsClient() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, authFetch } = useAuth();
  const { showToast } = useCart();
  const userId = user?.id || null;
  const authFetchRef = useRef(authFetch);
  authFetchRef.current = authFetch;

  const [reviews, setReviews] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingReview, setEditingReview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login?redirect=/reviews");
    }
  }, [authLoading, isAuthenticated, router]);

  const loadMyReviews = useCallback(async () => {
    if (!isAuthenticated || !userId) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        status: statusFilter,
      });
      const res = await authFetchRef.current(
        `/api/reviews/my-reviews?${params.toString()}`,
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not load your reviews");
      }
      setReviews(data.reviews || []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      setError(err.message || "Could not load your reviews");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, page, statusFilter, userId]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      loadMyReviews();
    }
  }, [authLoading, isAuthenticated, loadMyReviews]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/reviews/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not delete review");
      }
      showToast("Review deleted", "success");
      setDeleteTarget(null);
      await loadMyReviews();
    } catch (err) {
      showToast(err.message || "Could not delete review", "error", "Error");
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading || (!isAuthenticated && loading)) {
    return (
      <div className="min-h-[75vh] bg-[#F7F5EC] py-10">
        <Container size="md" className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </Container>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-8 sm:py-10">
      <Container size="md" className="space-y-6">
        <PageHeader
          title="My Reviews"
          subtitle="Track moderation status, edit feedback, or manage photos on your submitted reviews."
          breadcrumbs={[
            { label: "Home", href: "/" },
            { label: "Profile", href: "/profile" },
            { label: "My Reviews" },
          ]}
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={loadMyReviews}
              leftIcon={
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
              }
            >
              Refresh
            </Button>
          }
        />

        <Card padding="none" radius="xl" className="overflow-hidden shadow-sm">
          <div className="px-4 py-3 border-b border-[#EAE6D8] bg-[#F7F5EC]/40">
            <Tabs
              items={STATUS_TABS}
              value={statusFilter}
              variant="admin"
              onChange={(nextStatus) => {
                setStatusFilter(nextStatus);
                setPage(1);
              }}
            />
          </div>

          {loading && reviews.length === 0 ? (
            <div className="p-5 space-y-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-32 w-full rounded-2xl" />
              ))}
            </div>
          ) : error ? (
            <div className="p-6">
              <ErrorState
                centered={false}
                title="Could not load your reviews"
                description={error}
                action={
                  <Button variant="outline" size="sm" onClick={loadMyReviews}>
                    Retry
                  </Button>
                }
              />
            </div>
          ) : reviews.length === 0 ? (
            <EmptyState
              bordered={false}
              icon={<MessageSquare className="w-6 h-6" />}
              title="No reviews here yet"
              description={
                statusFilter === "all"
                  ? "Browse our collection and share feedback on products you love."
                  : "No reviews match this status filter."
              }
              action={
                statusFilter === "all" ? (
                  <Button href="/products" size="sm">
                    Browse Products
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setStatusFilter("all");
                      setPage(1);
                    }}
                  >
                    Show All Reviews
                  </Button>
                )
              }
            />
          ) : (
            <div
              className={`divide-y divide-[#EAE6D8] transition-opacity duration-150 ${
                loading ? "opacity-60 pointer-events-none" : ""
              }`}
            >
              {reviews.map((review) => {
                const statusMeta =
                  REVIEW_STATUS_BADGE[review.status] ||
                  REVIEW_STATUS_BADGE.pending;
                const productHref = review.product
                  ? `/products/${review.product.slug || review.product.id}`
                  : "/products";
                const submittedDate = review.createdAt
                  ? new Date(review.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "";

                return (
                  <article key={review.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <Link
                          href={productHref}
                          className="relative w-14 h-16 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0"
                        >
                          {review.product?.image ? (
                            <Image
                              src={review.product.image}
                              alt={review.product.name}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                              <Package className="w-5 h-5" />
                            </div>
                          )}
                        </Link>

                        <div className="min-w-0 space-y-1">
                          <Link
                            href={productHref}
                            className="text-sm font-semibold text-[#292D22] hover:text-[#606B45] line-clamp-1"
                          >
                            {review.product?.name || "Product"}
                          </Link>

                          <div className="flex flex-wrap items-center gap-2">
                            <StarRating value={review.rating} size="xs" />
                            <Badge variant={statusMeta.variant} size="xs">
                              {statusMeta.label}
                            </Badge>
                            {review.isVerifiedPurchase && (
                              <Badge
                                variant="success"
                                size="xs"
                                icon={<CheckCircle2 className="w-3 h-3" />}
                              >
                                Verified Purchase
                              </Badge>
                            )}
                            <span className="text-[11px] text-[#77796D]">
                              Submitted {submittedDate}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setEditingReview(review)}
                          leftIcon={<Edit3 className="w-3 h-3" />}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="danger-outline"
                          size="xs"
                          onClick={() => setDeleteTarget(review)}
                          leftIcon={<Trash2 className="w-3 h-3" />}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-[#292D22]">
                        {review.title}
                      </h3>
                      <p className="mt-1 text-xs sm:text-sm text-[#4A4E40] leading-relaxed whitespace-pre-line">
                        {review.description}
                      </p>
                    </div>

                    {review.status === "rejected" && review.rejectionReason && (
                      <Alert variant="error" title="Moderation Note">
                        {review.rejectionReason}
                      </Alert>
                    )}

                    {Array.isArray(review.images) && review.images.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {review.images.map((img, idx) => (
                          <div
                            key={`${img.publicId || img.url}-${idx}`}
                            className="relative w-14 h-14 rounded-xl overflow-hidden border border-[#EAE6D8] bg-[#F7F5EC]"
                          >
                            <Image
                              src={img.url}
                              alt={img.alt || review.title}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="text-[11px] text-[#77796D] flex items-center gap-1.5">
                      <ThumbsUp className="w-3 h-3 text-[#606B45]" />
                      <span>
                        {review.helpfulCount || 0} shopper
                        {review.helpfulCount === 1 ? "" : "s"} found this helpful
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            pageSize={pagination.limit}
            itemLabel="reviews"
            disabled={loading}
            onPageChange={setPage}
          />
        </Card>
      </Container>

      <ReviewFormModal
        isOpen={Boolean(editingReview)}
        onClose={() => setEditingReview(null)}
        productId={editingReview?.product?.id}
        productName={editingReview?.product?.name}
        existingReview={editingReview}
        onSuccess={loadMyReviews}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        variant="danger"
        title="Delete this review?"
        description="Your review and its attached photos will be permanently deleted."
        confirmLabel="Delete Review"
      />
    </div>
  );
}
