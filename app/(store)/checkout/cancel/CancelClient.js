"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { XCircle, ShoppingBag, ArrowLeft, RefreshCw, ShieldAlert } from "lucide-react";

export default function CancelClient() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order_id");

  return (
    <div className="min-h-[80vh] bg-[#F7F5EC] flex items-center justify-center px-4 py-16">
      <div className="bg-white rounded-3xl border border-[#EAE6D8] p-8 sm:p-10 max-w-lg w-full text-center shadow-xs">
        <div className="w-16 h-16 bg-amber-50 border border-amber-200 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-2xs">
          <XCircle className="w-9 h-9 stroke-[2.2]" />
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-wider uppercase bg-[#F7F5EC] border border-[#EAE6D8] text-[#77796D] mb-3">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
          Checkout Cancelled
        </span>

        <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#292D22] mb-3">
          Payment Was Not Completed
        </h1>

        <p className="text-sm text-[#77796D] mb-6 leading-relaxed">
          You cancelled the Stripe checkout process. No payment was captured, and no funds were deducted from your card. Your selected items are still safely saved in your shopping bag.
        </p>

        <div className="bg-[#F7F5EC] border border-[#EAE6D8] rounded-2xl p-4 text-xs text-[#77796D] mb-8 text-left space-y-1.5">
          <p className="font-semibold text-[#292D22]">Need assistance or want to try again?</p>
          <p>
            You can reopen your cart anytime, double-check your shipping details, or select an alternative payment method.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/checkout"
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#606B45] hover:bg-[#414B30] text-white text-xs font-semibold text-center transition-colors shadow-xs flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Checkout
          </Link>

          <Link
            href="/cart"
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white hover:bg-[#F7F5EC] border border-[#EAE6D8] text-[#292D22] text-xs font-semibold text-center transition-colors flex items-center justify-center gap-2"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#606B45]" /> Review Bag
          </Link>
        </div>
      </div>
    </div>
  );
}
