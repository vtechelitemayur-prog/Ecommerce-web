"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldAlert, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import ProductForm from "@/components/admin/ProductForm";

export default function EditProductClient({ productId }) {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, authFetch, isAdmin } = useAuth();
  const { showToast } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    async function loadProduct() {
      try {
        setLoading(true);
        const res = await authFetch(`/api/products/${productId}`);
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load product details");
        }

        setProduct(data.product);
      } catch (err) {
        console.error("Failed to fetch product:", err);
        setFetchError(err.message || "Failed to load product");
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading && isAuthenticated && isAdmin && productId) {
      loadProduct();
    }
  }, [authLoading, isAuthenticated, isAdmin, productId, authFetch]);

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

      showToast(`Product "${data.product.name}" updated successfully!`, "success", "Saved Changes");
      router.push("/admin/products");
    } catch (err) {
      console.error("Update failed:", err);
      showToast(err.message || "Could not update product", "error", "Update Failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC]">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#606B45] animate-spin mx-auto" />
          <p className="text-xs text-[#77796D]">Loading product details...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC] px-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#EAE6D8] p-8 text-center shadow-sm">
          <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto mb-3" />
          <h2 className="text-xl font-semibold text-[#292D22] font-heading mb-1.5">
            Admin Access Required
          </h2>
          <p className="text-xs text-[#77796D] mb-5">
            You must be an administrator to edit product records.
          </p>
          <Link href="/admin/login" className="mp-btn-primary px-6 py-2.5 text-xs">
            Sign In to Admin Portal
          </Link>
        </div>
      </div>
    );
  }

  if (fetchError || !product) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC] px-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#EAE6D8] p-8 text-center shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-[#292D22] font-heading">
            {fetchError || "Product Not Found"}
          </h2>
          <p className="text-xs text-[#77796D]">
            The product you are trying to edit does not exist or may have been removed.
          </p>
          <Link href="/admin/products" className="mp-btn-outline px-6 py-2.5 text-xs inline-block">
            Back to Catalog
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F5EC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs text-[#77796D] hover:text-[#292D22] transition-colors mb-3 font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Products
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
              Edit Product: {product.name}
            </h1>
          </div>
          <p className="text-xs text-[#77796D] mt-0.5">
            Update pricing, photography, sizes, colors, and variant stock
          </p>
        </div>

        <ProductForm
          initialData={product}
          isEdit={true}
          onSubmit={handleUpdateProduct}
          isSubmitting={isSubmitting}
        />
      </div>
    </div>
  );
}
