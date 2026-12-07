"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Mail,
  Package,
  RotateCcw,
  ShoppingBag,
  ThumbsUp,
  Trash2,
  UserRound,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  formatOrderCurrency,
  formatOrderDate,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from "@/lib/order-status";
import {
  Alert,
  Badge,
  Button,
  FormField,
  Modal,
  Skeleton,
  Textarea,
} from "@/components/ui";
import StarRating from "@/components/reviews/StarRating";

const REVIEW_STATUS_BADGE = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
};

export default function ReviewDetailModal({
  review: initialReview,
  isOpen,
  onClose,
  canModerate = false,
  canDelete = false,
  onModerate,
  onRequestDelete,
  moderating = false,
}) {
  const { authFetch } = useAuth();
  const authFetchRef = useRef(authFetch);
  authFetchRef.current = authFetch;
  const [review, setReview] = useState(initialReview);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [rejectingMode, setRejectingMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [activeImage, setActiveImage] = useState(null);

  useEffect(() => {
    setReview(initialReview);
    setRejectingMode(false);
    setRejectionReason(initialReview?.rejectionReason || "");
    setReasonError("");
    setActiveImage(null);
  }, [initialReview, isOpen]);

  useEffect(() => {
    if (!isOpen || !initialReview?.id) return undefined;
    let active = true;
    setLoadingDetail(true);

    authFetchRef.current(`/api/admin/reviews/${initialReview.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success && data.review) {
          setReview(data.review);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [initialReview?.id, isOpen]);

  if (!review) return null;

  const statusMeta =
    REVIEW_STATUS_BADGE[review.status] || REVIEW_STATUS_BADGE.pending;
  const orderStatusMeta = review.order
    ? getOrderStatusMeta(review.order.orderStatus)
    : null;
  const paymentStatusMeta = review.order
    ? getPaymentStatusMeta(review.order.paymentStatus)
    : null;

  const submitReject = async () => {
    const trimmed = rejectionReason.trim();
    if (trimmed.length < 3) {
      setReasonError("Please enter a rejection reason (at least 3 characters).");
      return;
    }
    setReasonError("");
    await onModerate?.(review, "rejected", trimmed);
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={moderating ? undefined : onClose}
        title="Review Details & Moderation"
        description={`Submitted on ${formatOrderDate(review.createdAt)}`}
        size="lg"
        closeOnBackdrop={!moderating}
      >
        <div className="space-y-5">
          {/* Header Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE6D8]">
            <div className="flex flex-wrap items-center gap-2">
              <StarRating value={review.rating} size="md" showValue />
              <Badge variant={statusMeta.variant} size="sm">
                {statusMeta.label}
              </Badge>
              {review.isVerifiedPurchase ? (
                <Badge
                  variant="success"
                  size="sm"
                  icon={<CheckCircle2 className="w-3 h-3" />}
                >
                  Verified Purchase
                </Badge>
              ) : (
                <Badge variant="neutral" size="sm">
                  Non-Verified
                </Badge>
              )}
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs text-[#77796D]">
              <ThumbsUp className="w-3.5 h-3.5 text-[#606B45]" />
              {review.helpfulCount || 0} helpful votes
            </span>
          </div>

          {/* Review Content */}
          <div className="rounded-2xl border border-[#EAE6D8] bg-[#FAF9F5] p-4 space-y-2.5">
            <h3 className="text-base font-semibold text-[#292D22]">
              {review.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#4A4E40] leading-relaxed whitespace-pre-line">
              {review.description}
            </p>

            {Array.isArray(review.images) && review.images.length > 0 && (
              <div className="pt-2 flex flex-wrap gap-2.5">
                {review.images.map((img, idx) => (
                  <button
                    key={`${img.publicId || img.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#EAE6D8] bg-white hover:border-[#606B45] transition-colors cursor-pointer"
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
          </div>

          {review.status === "rejected" && review.rejectionReason && (
            <Alert variant="error" title="Rejection Reason">
              {review.rejectionReason}
            </Alert>
          )}

          {/* Customer, Product, Order Summary Grid */}
          {loadingDetail ? (
            <Skeleton className="h-28 w-full rounded-2xl" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Customer Card */}
              <div className="rounded-2xl border border-[#EAE6D8] bg-white p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#606B45] uppercase tracking-wider">
                  <UserRound className="w-3.5 h-3.5" />
                  Customer
                </div>
                {review.customer ? (
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-[#292D22] text-sm">
                      {review.customer.name}
                    </p>
                    <p className="text-[#77796D] flex items-center gap-1.5">
                      <Mail className="w-3 h-3" />
                      {review.customer.email}
                    </p>
                    {review.customer.createdAt && (
                      <p className="text-[11px] text-stone-400">
                        Joined {formatOrderDate(review.customer.createdAt)}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#77796D]">Customer record unavailable</p>
                )}
              </div>

              {/* Product Card */}
              <div className="rounded-2xl border border-[#EAE6D8] bg-white p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#606B45] uppercase tracking-wider">
                  <Package className="w-3.5 h-3.5" />
                  Product
                </div>
                {review.product ? (
                  <div className="flex items-start gap-3">
                    <div className="relative w-12 h-14 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                      {review.product.image ? (
                        <Image
                          src={review.product.image}
                          alt={review.product.name}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 space-y-0.5 text-xs">
                      <p className="font-semibold text-[#292D22] truncate">
                        {review.product.name}
                      </p>
                      <p className="text-[#77796D] font-mono text-[11px]">
                        SKU: {review.product.SKU || "N/A"}
                      </p>
                      <p className="text-[#77796D]">
                        {formatOrderCurrency(review.product.price, "usd")} ·{" "}
                        {review.product.rating?.toFixed(1) || "0.0"}★ (
                        {review.product.numReviews || 0})
                      </p>
                      <Link
                        href={`/products/${review.product.slug || review.product.id}`}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#606B45] hover:underline"
                      >
                        View Product <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#77796D]">Product unavailable</p>
                )}
              </div>

              {/* Linked Order Card (if Verified Purchase) */}
              {review.order && (
                <div className="sm:col-span-2 rounded-2xl border border-[#EAE6D8] bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#606B45] uppercase tracking-wider">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Associated Order
                    </div>
                    <Link
                      href={`/admin/orders/${review.order.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#606B45] hover:underline"
                    >
                      Open Order {review.order.orderNumber}
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#77796D]">
                    <span className="font-mono font-semibold text-[#292D22]">
                      {review.order.orderNumber}
                    </span>
                    {orderStatusMeta && (
                      <Badge variant={orderStatusMeta.variant} size="xs">
                        Order: {orderStatusMeta.label}
                      </Badge>
                    )}
                    {paymentStatusMeta && (
                      <Badge variant={paymentStatusMeta.variant} size="xs">
                        Payment: {paymentStatusMeta.label}
                      </Badge>
                    )}
                    <span className="uppercase">{review.order.paymentMethod}</span>
                    <span className="font-semibold text-[#292D22]">
                      {formatOrderCurrency(
                        review.order.totalAmount,
                        review.order.currency,
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Rejection Reason Composer */}
          {rejectingMode && canModerate && (
            <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4 space-y-3">
              <FormField
                label="Rejection Reason"
                htmlFor="admin-rejection-reason"
                required
                error={reasonError}
                hint="Shown to the customer in their review status panel."
              >
                <Textarea
                  id="admin-rejection-reason"
                  rows={3}
                  maxLength={500}
                  placeholder="Explain why this review cannot be published (e.g. off-topic, spam, inappropriate content)..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={moderating}
                  onClick={() => {
                    setRejectingMode(false);
                    setReasonError("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="xs"
                  loading={moderating}
                  onClick={submitReject}
                >
                  Confirm Rejection
                </Button>
              </div>
            </div>
          )}

          {/* Footer Moderation Actions */}
          {(canModerate || canDelete) && (
            <div className="pt-3 border-t border-[#EAE6D8] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {canModerate && review.status !== "approved" && (
                  <Button
                    type="button"
                    size="sm"
                    loading={moderating}
                    onClick={() => onModerate?.(review, "approved", "")}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Approve Review
                  </Button>
                )}

                {canModerate && review.status !== "rejected" && !rejectingMode && (
                  <Button
                    type="button"
                    variant="danger-outline"
                    size="sm"
                    disabled={moderating}
                    onClick={() => setRejectingMode(true)}
                    leftIcon={<XCircle className="w-3.5 h-3.5" />}
                  >
                    Reject
                  </Button>
                )}

                {canModerate && review.status === "rejected" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={moderating}
                    onClick={() => onModerate?.(review, "pending", "")}
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  >
                    Restore to Pending
                  </Button>
                )}
              </div>

              {canDelete && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={moderating}
                  onClick={() => onRequestDelete?.(review)}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                >
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(activeImage)}
        onClose={() => setActiveImage(null)}
        title="Uploaded Review Image"
        size="lg"
      >
        {activeImage && (
          <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#F7F5EC]">
            <Image
              src={activeImage.url}
              alt={activeImage.alt || "Review photo"}
              fill
              className="object-contain"
              unoptimized
            />
          </div>
        )}
      </Modal>
    </>
  );
}
