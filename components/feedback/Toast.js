"use client";

import { CheckCircle2, ShoppingBag, Heart, Info, X } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

export default function ToastContainer() {
  const { toasts, dismissToast, openCheckout } = useCart();

  if (!toasts || toasts.length === 0) return null;

  const iconMap = {
    success: <CheckCircle2 className="w-4 h-4 text-[#606B45]" />,
    cart: <ShoppingBag className="w-4 h-4 text-[#606B45]" />,
    wishlist: <Heart className="w-4 h-4 text-red-500 fill-red-500" />,
    info: <Info className="w-4 h-4 text-[#77796D]" />,
  };

  return (
    <div
      aria-live="polite"
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 z-[10000] flex flex-col gap-2.5 sm:max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="alert"
          className="pointer-events-auto animate-slide-up bg-white border border-[#EAE6D8] shadow-lg rounded-2xl px-3.5 py-3 flex items-center gap-3 w-full sm:min-w-[320px]"
        >
          <div className="w-9 h-9 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center shrink-0">
            {iconMap[toast.variant] || iconMap.success}
          </div>

          <div className="flex-1 min-w-0">
            {toast.title && (
              <p className="text-xs font-semibold text-[#292D22] font-heading">
                {toast.title}
              </p>
            )}
            <p className="text-xs text-[#77796D] truncate">{toast.message}</p>
          </div>

          {toast.variant === "cart" && (
            <button
              type="button"
              onClick={() => {
                dismissToast(toast.id);
                openCheckout();
              }}
              className="text-[11px] font-semibold text-[#606B45] hover:text-[#414B30] bg-[#F7F5EC] hover:bg-[#EAE6D8] px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
            >
              View Bag
            </button>
          )}

          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="p-1 text-[#77796D] hover:text-[#292D22] rounded-lg hover:bg-[#F7F5EC] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
