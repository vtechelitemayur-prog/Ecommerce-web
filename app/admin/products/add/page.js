"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldAlert, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import ProductForm from "@/components/admin/ProductForm";

export default function AddProductPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, authFetch, isAdmin } = useAuth();
  const { showToast } = useCart();
  const [isSubmitting, setIsSubmitting] = useState(false);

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

      showToast(`Product "${data.product.name}" created successfully!`, "success", "Product Published");
      router.push("/admin/products");
    } catch (err) {
      console.error("Create product failed:", err);
      showToast(err.message || "An error occurred", "error", "Submission Failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center bg-[#F7F5EC]">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#606B45] animate-spin mx-auto" />
          <p className="text-xs text-[#77796D]">Checking permissions...</p>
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
            Only administrators can add new products.
          </p>
          <Link href="/admin/login" className="mp-btn-primary px-6 py-2.5 text-xs">
            Sign In to Admin Portal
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
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
            Add New Product
          </h1>
          <p className="text-xs text-[#77796D] mt-0.5">
            Create a piece with photography, variant inventory, and pricing details
          </p>
        </div>

        <ProductForm
          onSubmit={handleCreateProduct}
          isSubmitting={isSubmitting}
        />
      </div>
    </div>
  );
}
