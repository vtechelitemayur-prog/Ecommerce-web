"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import ProductForm from "@/components/admin/products/ProductForm";
import { ConfirmDialog, ErrorState } from "@/components/feedback";
import { Button, Card, Modal, Skeleton } from "@/components/ui";

export default function EditProductClient({
  productId,
  isModal = false,
  onClose,
  onSaved,
}) {
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading: authLoading,
    authFetch,
    isAdmin,
    hasPermission,
  } = useAuth();
  const { showToast } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadProduct() {
      try {
        setLoading(true);
        const res = await authFetch(`/api/products/${productId}`, {
          signal: controller.signal,
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load product details");
        }

        if (isActive) setProduct(data.product);
      } catch (err) {
        if (isActive && !controller.signal.aborted) {
          console.error("Failed to fetch product:", err);
          setFetchError(err.message || "Failed to load product");
        }
      } finally {
        if (isActive) setLoading(false);
      }
    }

    if (
      !authLoading &&
      isAuthenticated &&
      isAdmin &&
      hasPermission("products.edit") &&
      productId
    ) {
      loadProduct();
    }

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [authLoading, isAuthenticated, isAdmin, hasPermission, productId, authFetch]);

  const handleRequestClose = () => {
    if (!isModal || isSubmitting) return;
    if (hasUnsavedChanges) {
      setShowDiscardDialog(true);
      return;
    }
    onClose?.();
  };

  const handleDiscard = () => {
    setShowDiscardDialog(false);
    setHasUnsavedChanges(false);
    onClose?.();
  };

  const handleUpdateProduct = async (productData) => {
    try {
      setIsSubmitting(true);
      const res = await authFetch(`/api/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update product");
      }

      showToast(
        `Product "${data.product.name}" updated successfully!`,
        "success",
        "Saved Changes"
      );
      if (isModal) {
        setHasUnsavedChanges(false);
        onSaved?.(data.product);
        onClose?.();
      } else {
        router.push("/admin/products");
      }
    } catch (err) {
      console.error("Update failed:", err);
      showToast(err.message || "Could not update product", "error", "Update Failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderModal = (children) => (
    <>
      <Modal
        isOpen
        onClose={handleRequestClose}
        title={product ? `Edit ${product.name}` : "Edit Product"}
        description="Update product details, pricing, images, and inventory."
        size="xl"
        className="!max-w-5xl"
        bodyClassName="p-3 sm:p-5"
      >
        {children}
      </Modal>
      <ConfirmDialog
        isOpen={showDiscardDialog}
        onClose={() => setShowDiscardDialog(false)}
        onConfirm={handleDiscard}
        title="Discard unsaved changes?"
        description="Your product edits will be lost if you close this window."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        variant="warning"
      />
    </>
  );

  if (authLoading || loading) {
    const loadingState = (
      <div className="space-y-5 animate-pulse">
        <Skeleton className="h-7 w-1/3" />
        <Card className="space-y-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
        <Card className="space-y-4">
          <Skeleton className="h-5 w-32" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
          <Skeleton className="h-48 w-full" />
        </Card>
      </div>
    );
    return isModal ? renderModal(loadingState) : loadingState;
  }

  if (!isAuthenticated || !isAdmin || !hasPermission("products.edit")) {
    const accessError = (
      <ErrorState
        variant="warning"
        title="Admin Access Required"
        description="You do not have permission to edit product records."
        action={
          isModal ? (
            <Button onClick={handleRequestClose} size="sm">
              Close
            </Button>
          ) : (
            <Button href="/admin/login" size="sm">
              Sign In to Admin Portal
            </Button>
          )
        }
      />
    );
    return isModal ? renderModal(accessError) : accessError;
  }

  if (fetchError || !product) {
    const productError = (
      <ErrorState
        title={fetchError || "Product Not Found"}
        description="The product you are trying to edit does not exist or may have been removed."
        action={
          isModal ? (
            <Button onClick={handleRequestClose} variant="outline" size="sm">
              Close
            </Button>
          ) : (
            <Button href="/admin/products" variant="outline" size="sm">
              Back to Catalog
            </Button>
          )
        }
      />
    );
    return isModal ? renderModal(productError) : productError;
  }

  const productForm = (
    <ProductForm
      initialData={product}
      isEdit
      onSubmit={handleUpdateProduct}
      onCancel={isModal ? handleRequestClose : undefined}
      onDirtyChange={isModal ? setHasUnsavedChanges : undefined}
      isSubmitting={isSubmitting}
    />
  );

  if (isModal) {
    return renderModal(productForm);
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1.5 text-xs text-[#77796D] hover:text-[#292D22] transition-colors mb-2 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Products
        </Link>
        <h2 className="text-xl sm:text-2xl font-semibold text-[#292D22] font-heading">
          {product.name}
        </h2>
        <p className="text-xs text-[#77796D] mt-0.5">
          Update pricing, photography, sizes, colors, and variant stock.
        </p>
      </div>

      {productForm}
    </div>
  );
}
