"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Mail,
  MessageSquarePlus,
  Package,
  ShoppingBag,
  Store,
  ThumbsUp,
  Trash2,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  formatOrderCurrency,
  formatOrderDate,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from "@/lib/order-status";
import {
  Badge,
  Button,
  FormField,
  Modal,
  Skeleton,
  Textarea,
} from "@/components/ui";
import StarRating from "@/components/reviews/StarRating";

export default function ReviewDetailModal({
  review: initialReview,
  isOpen,
  onClose,
  canReply = false,
  canDelete = false,
  initialReplying = false,
  onSaveReply,
  onDeleteReply,
  onRequestDelete,
  savingReply = false,
}) {
  const { authFetch } = useAuth();
  const authFetchRef = useRef(authFetch);
  authFetchRef.current = authFetch;
  const [review, setReview] = useState(initialReview);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [replyMode, setReplyMode] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [replyError, setReplyError] = useState("");
  const [activeImage, setActiveImage] = useState(null);

  useEffect(() => {
    setReview(initialReview);
    setReplyMode(Boolean(isOpen && initialReplying && canReply));
    setReplyMessage(initialReview?.adminReply?.message || "");
    setReplyError("");
    setActiveImage(null);
  }, [initialReview, isOpen, initialReplying, canReply]);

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

  const orderStatusMeta = review.order
    ? getOrderStatusMeta(review.order.orderStatus)
    : null;
  const paymentStatusMeta = review.order
    ? getPaymentStatusMeta(review.order.paymentStatus)
    : null;

  const handleReplySubmit = async (event) => {
    event.preventDefault();
    const trimmed = replyMessage.trim();
    if (trimmed.length < 2) {
      setReplyError("Please enter a store reply (at least 2 characters).");
      return;
    }
    setReplyError("");
    const updated = await onSaveReply?.(review, trimmed);
    if (updated) {
      setReview(updated);
      setReplyMessage(updated.adminReply?.message || "");
      setReplyMode(false);
    }
  };

  const handleDeleteReplyClick = async () => {
    const updated = await onDeleteReply?.(review);
    if (updated) {
      setReview(updated);
      setReplyMessage("");
      setReplyMode(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={savingReply ? undefined : onClose}
        title="Customer Review & Store Reply"
        description={`Submitted on ${formatOrderDate(review.createdAt)}`}
        size="lg"
        closeOnBackdrop={!savingReply}
      >
        <div className="space-y-5">
          {/* Header Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE6D8]">
            <div className="flex flex-wrap items-center gap-2">
              <StarRating value={review.rating} size="md" showValue />
              <Badge variant="success" size="sm">
                Published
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

          {/* Official Store Reply Section */}
          <div className="rounded-2xl border border-[#DDE2D0] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#414B30] uppercase tracking-wider">
                <Store className="w-3.5 h-3.5 text-[#606B45]" />
                Mayur Poshak Store Reply
              </div>
              {review.adminReply?.repliedAt && (
                <span className="text-[11px] text-[#77796D]">
                  {review.adminReply.repliedBy?.name
                    ? `By ${review.adminReply.repliedBy.name} · `
                    : ""}
                  {formatOrderDate(
                    review.adminReply.updatedAt || review.adminReply.repliedAt,
                  )}
                  {review.adminReply.updatedAt ? " (Edited)" : ""}
                </span>
              )}
            </div>

            {replyMode && canReply ? (
              <form onSubmit={handleReplySubmit} className="space-y-3">
                <FormField
                  label={
                    review.adminReply?.message
                      ? "Edit Official Response"
                      : "Write Official Response"
                  }
                  htmlFor="admin-store-reply"
                  required
                  error={replyError}
                  hint="Displayed publicly below this customer review."
                >
                  <Textarea
                    id="admin-store-reply"
                    rows={3}
                    maxLength={1000}
                    placeholder="Thank the customer or address their delivery/product feedback..."
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                  />
                </FormField>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={savingReply}
                    onClick={() => {
                      setReplyMode(false);
                      setReplyMessage(review.adminReply?.message || "");
                      setReplyError("");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="xs"
                    loading={savingReply}
                  >
                    {review.adminReply?.message ? "Update Reply" : "Publish Reply"}
                  </Button>
                </div>
              </form>
            ) : review.adminReply?.message ? (
              <div className="space-y-2.5">
                <p className="text-xs sm:text-sm text-[#292D22] leading-relaxed whitespace-pre-line rounded-xl bg-[#F7F5EC]/60 border border-[#EAE6D8] p-3">
                  {review.adminReply.message}
                </p>
                {canReply && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={savingReply}
                      onClick={() => {
                        setReplyMessage(review.adminReply?.message || "");
                        setReplyError("");
                        setReplyMode(true);
                      }}
                      leftIcon={<Edit3 className="w-3 h-3" />}
                    >
                      Edit Reply
                    </Button>
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="xs"
                      loading={savingReply}
                      onClick={handleDeleteReplyClick}
                      leftIcon={<Trash2 className="w-3 h-3" />}
                    >
                      Delete Reply
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#77796D]">
                <span>No store response published yet.</span>
                {canReply && (
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => {
                      setReplyMessage("");
                      setReplyError("");
                      setReplyMode(true);
                    }}
                    leftIcon={<MessageSquarePlus className="w-3.5 h-3.5" />}
                  >
                    Reply to Review
                  </Button>
                )}
              </div>
            )}
          </div>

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

          {/* Footer Delete Action */}
          {canDelete && (
            <div className="pt-3 border-t border-[#EAE6D8] flex justify-end">
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={savingReply}
                onClick={() => onRequestDelete?.(review)}
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              >
                Delete Review
              </Button>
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
