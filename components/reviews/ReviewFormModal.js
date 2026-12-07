"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  Alert,
  Button,
  FormField,
  Input,
  Modal,
  Textarea,
} from "@/components/ui";
import { FormActions } from "@/components/forms";
import StarRating from "./StarRating";

const MAX_IMAGES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
];

export function ReviewFormModal({
  isOpen,
  onClose,
  productId,
  productName,
  existingReview = null,
  onSuccess,
}) {
  const { authFetch } = useAuth();
  const { showToast } = useCart();
  const fileInputRef = useRef(null);
  const unsavedUploadsRef = useRef(new Set());
  const existingReviewRef = useRef(existingReview);
  existingReviewRef.current = existingReview;
  const existingReviewId = existingReview?.id || existingReview?._id || null;
  const isEdit = Boolean(existingReviewId);

  const [rating, setRating] = useState(existingReview?.rating || 5);
  const [title, setTitle] = useState(existingReview?.title || "");
  const [description, setDescription] = useState(
    existingReview?.description || "",
  );
  const [images, setImages] = useState(existingReview?.images || []);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const targetReview = existingReviewRef.current;
    setRating(targetReview?.rating || 5);
    setTitle(targetReview?.title || "");
    setDescription(targetReview?.description || "");
    setImages(targetReview?.images || []);
    setFormError("");
    unsavedUploadsRef.current = new Set();
  }, [isOpen, existingReviewId]);

  const deleteTemporaryUpload = async (publicId) => {
    if (!publicId || !unsavedUploadsRef.current.has(publicId)) return;
    unsavedUploadsRef.current.delete(publicId);
    try {
      await authFetch("/api/reviews/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicId }),
      });
    } catch {
      // Non-fatal cleanup
    }
  };

  const cleanupAllUnsavedUploads = async () => {
    const pendingIds = Array.from(unsavedUploadsRef.current);
    if (pendingIds.length === 0) return;
    unsavedUploadsRef.current.clear();
    await Promise.allSettled(
      pendingIds.map((publicId) =>
        authFetch("/api/reviews/upload", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ publicId }),
        }),
      ),
    );
  };

  const handleClose = async () => {
    if (submitting || uploading) return;
    await cleanupAllUnsavedUploads();
    onClose?.();
  };

  const handleFilesSelected = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0) return;

    if (images.length + files.length > MAX_IMAGES) {
      showToast(
        `You can attach up to ${MAX_IMAGES} images per review.`,
        "error",
        "Image Limit",
      );
      return;
    }

    const invalid = files.find(
      (file) => file.size > MAX_FILE_SIZE || !ALLOWED_TYPES.includes(file.type),
    );
    if (invalid) {
      showToast(
        invalid.size > MAX_FILE_SIZE
          ? `${invalid.name} exceeds 5MB limit`
          : `${invalid.name} is not a supported JPG/PNG/WEBP/AVIF file`,
        "error",
        "Invalid File",
      );
      return;
    }

    setUploading(true);
    setFormError("");
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await authFetch("/api/reviews/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Failed to upload ${file.name}`);
        }

        unsavedUploadsRef.current.add(data.image.publicId);
        setImages((prev) => [...prev, data.image]);
      }
      showToast("Photo uploaded", "success");
    } catch (err) {
      showToast(err.message || "Could not upload photo", "error", "Upload Failed");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = async (indexToRemove) => {
    const target = images[indexToRemove];
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    if (target?.publicId) {
      await deleteTemporaryUpload(target.publicId);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || uploading) return;

    setFormError("");
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setFormError("Please choose a rating between 1 and 5 stars.");
      return;
    }
    if (trimmedTitle.length < 3) {
      setFormError("Review title must be at least 3 characters.");
      return;
    }
    if (trimmedDescription.length < 10) {
      setFormError("Please write at least 10 characters describing your experience.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isEdit
        ? `/api/reviews/${existingReview.id || existingReview._id}`
        : `/api/products/${productId}/reviews`;
      const method = isEdit ? "PUT" : "POST";

      const res = await authFetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          title: trimmedTitle,
          description: trimmedDescription,
          images,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not save your review");
      }

      unsavedUploadsRef.current.clear();
      showToast(
        data.message ||
          (isEdit
            ? "Review updated and submitted for moderation"
            : "Review submitted for moderation"),
        "success",
        isEdit ? "Review Updated" : "Thank You!",
      );
      onSuccess?.(data.review);
      onClose?.();
    } catch (err) {
      setFormError(err.message || "Could not submit review");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEdit ? "Edit Your Review" : "Write a Customer Review"}
      description={productName ? `For ${productName}` : undefined}
      size="md"
      closeOnBackdrop={!submitting && !uploading}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Alert variant="info">
          {isEdit
            ? "Updating your review resets its status to Pending until our team re-approves it."
            : "Reviews undergo quick moderation before appearing on the storefront."}
        </Alert>

        {formError && <Alert variant="error">{formError}</Alert>}

        <FormField label="Overall Rating" required>
          <div className="pt-1">
            <StarRating
              value={rating}
              size="lg"
              interactive
              onChange={setRating}
            />
          </div>
        </FormField>

        <FormField
          label="Review Headline"
          htmlFor="review-title"
          required
          hint="Summarize your impression in a few words (3–120 chars)."
        >
          <Input
            id="review-title"
            required
            minLength={3}
            maxLength={120}
            placeholder="e.g. Breathable linen and tailored fit"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </FormField>

        <FormField
          label="Written Review"
          htmlFor="review-description"
          required
          hint={`${description.trim().length}/2000 characters (minimum 10)`}
        >
          <Textarea
            id="review-description"
            required
            rows={4}
            minLength={10}
            maxLength={2000}
            placeholder="Share details on fabric feel, sizing, stitching quality, or styling..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </FormField>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#292D22]">
              Photos (Optional, up to {MAX_IMAGES})
            </span>
            <span className="text-[11px] text-[#77796D]">
              {images.length}/{MAX_IMAGES} added
            </span>
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              {images.map((img, idx) => (
                <div
                  key={`${img.publicId}-${idx}`}
                  className="group relative aspect-square rounded-xl overflow-hidden border border-[#EAE6D8] bg-[#F7F5EC]"
                >
                  <Image
                    src={img.url}
                    alt={img.alt || `Review upload ${idx + 1}`}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    aria-label="Remove review photo"
                    className="absolute top-1 right-1 p-1 rounded-full bg-red-600 text-white shadow-xs opacity-90 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {images.length < MAX_IMAGES && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
                disabled={uploading}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={uploading}
                disabled={uploading || submitting}
                onClick={() => fileInputRef.current?.click()}
                leftIcon={
                  uploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )
                }
              >
                {uploading ? "Uploading photo..." : "Add Photos"}
              </Button>
              <span className="ml-2 text-[11px] text-[#77796D]">
                JPG, PNG, WEBP, AVIF · Max 5MB each
              </span>
            </div>
          )}
        </div>

        <FormActions
          onCancel={handleClose}
          cancelLabel="Cancel"
          submitLabel={isEdit ? "Update Review" : "Submit Review"}
          isSubmitting={submitting}
          submitDisabled={uploading}
        />
      </form>
    </Modal>
  );
}

export default ReviewFormModal;
