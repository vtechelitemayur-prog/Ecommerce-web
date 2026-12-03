"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import ProductForm from "@/components/admin/products/ProductForm";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui";

export default function AddProductPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading: authLoading,
    authFetch,
    isAdmin,
    hasPermission,
  } = useAuth();
  const { showToast } = useCart();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);

  const handleDirtyChange = useCallback((isDirty) => {
    setHasUnsavedChanges(isDirty);
  }, []);

  const handleCancel = (event) => {
    event?.preventDefault();
    if (isSubmitting) return;
    if (hasUnsavedChanges) {
      setShowDiscardDialog(true);
      return;
    }
    router.push("/admin/products");
  };

  const handleDiscard = () => {
    setShowDiscardDialog(false);
    router.push("/admin/products");
  };

  const handleCreateProduct = async (productData) => {
    try {
      setIsSubmitting(true);
      const res = await authFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create product");
      }

      showToast(
        `Product "${data.product.name}" created successfully!`,
        "success",
        data.product.status === "draft"
          ? "Draft Saved"
          : data.product.status === "archived"
            ? "Product Archived"
            : "Product Created",
      );
      router.push("/admin/products");
    } catch (err) {
      console.error("Create product failed:", err);
      showToast(err.message || "An error occurred", "error", "Submission Failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return <LoadingState message="Checking permissions..." />;
  }

  if (!isAuthenticated || !isAdmin || !hasPermission("products.create")) {
    return (
      <ErrorState
        variant="warning"
        title="Admin Access Required"
        description="You do not have permission to create products."
        action={
          <Button href="/admin/login" size="sm">
            Sign In to Admin Portal
          </Button>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="border-b border-[#EAE6D8] pb-5">
        <Link
          href="/admin/products"
          onClick={handleCancel}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#77796D] transition-colors hover:text-[#292D22]"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          Back to Products
        </Link>
        <p className="mt-1 max-w-2xl text-sm text-[#77796D]">
          Create a product listing with pricing, images, and inventory.
        </p>
      </header>

      <ProductForm
        onSubmit={handleCreateProduct}
        onCancel={handleCancel}
        onDirtyChange={handleDirtyChange}
        isSubmitting={isSubmitting}
      />

      <ConfirmDialog
        isOpen={showDiscardDialog}
        onClose={() => setShowDiscardDialog(false)}
        onConfirm={handleDiscard}
        title="Discard unsaved product?"
        description="Your product changes will be lost if you leave this page."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        variant="warning"
      />
    </div>
  );
}
