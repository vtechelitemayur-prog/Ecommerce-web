"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  xs: {
    wrap: "rounded-lg p-0.5 gap-1",
    btn: "w-5.5 h-5.5 rounded",
    icon: "w-2.5 h-2.5",
    count: "w-5 text-[11px]",
  },
  sm: {
    wrap: "rounded-xl p-1 gap-1",
    btn: "w-7 h-7 sm:w-8 sm:h-8 rounded-lg",
    icon: "w-3.5 h-3.5",
    count: "w-8 text-xs sm:text-sm",
  },
  md: {
    wrap: "rounded-xl p-1 gap-1",
    btn: "w-9 h-9 rounded-lg",
    icon: "w-3.5 h-3.5",
    count: "min-w-[2.5rem] px-2 text-sm",
  },
};

/**
 * Accessible quantity stepper control reused across Product Detail, Cart, and Checkout.
 */
export function QuantityStepper({
  value = 1,
  min = 1,
  max = Number.POSITIVE_INFINITY,
  onIncrease,
  onDecrease,
  onRemove,
  size = "sm",
  className,
}) {
  const cfg = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const isAtMin = value <= min;
  const isAtMax = value >= max;
  const showRemove = isAtMin && typeof onRemove === "function";

  return (
    <div
      className={cn(
        "inline-flex items-center bg-[#F7F5EC] border border-[#EAE6D8] shrink-0",
        cfg.wrap,
        className
      )}
    >
      <button
        type="button"
        onClick={showRemove ? onRemove : onDecrease}
        disabled={!showRemove && isAtMin}
        aria-label={showRemove ? "Remove item" : "Decrease quantity"}
        className={cn(
          "bg-white border border-[#EAE6D8] text-[#292D22] hover:bg-[#606B45] hover:text-white hover:border-[#606B45]",
          "disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-[#292D22] disabled:hover:border-[#EAE6D8] disabled:cursor-not-allowed",
          "flex items-center justify-center transition-all shadow-2xs active:scale-95",
          cfg.btn
        )}
      >
        {showRemove ? (
          <Trash2 className={cn(cfg.icon, "text-red-500")} />
        ) : (
          <Minus className={cfg.icon} />
        )}
      </button>

      <span
        aria-live="polite"
        className={cn(
          "text-center font-semibold text-[#292D22] select-none",
          cfg.count
        )}
      >
        {value}
      </span>

      <button
        type="button"
        onClick={onIncrease}
        disabled={isAtMax}
        aria-label="Increase quantity"
        className={cn(
          "bg-white border border-[#EAE6D8] text-[#292D22] hover:bg-[#606B45] hover:text-white hover:border-[#606B45]",
          "disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-[#292D22] disabled:hover:border-[#EAE6D8] disabled:cursor-not-allowed",
          "flex items-center justify-center transition-all shadow-2xs active:scale-95",
          cfg.btn
        )}
      >
        <Plus className={cfg.icon} />
      </button>
    </div>
  );
}

export default QuantityStepper;
