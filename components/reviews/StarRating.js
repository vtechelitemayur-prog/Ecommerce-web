"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

const SIZE_MAP = {
  xs: "w-3 h-3",
  sm: "w-3.5 h-3.5",
  md: "w-4 h-4",
  lg: "w-6 h-6",
};

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export function StarRating({
  value = 0,
  size = "md",
  interactive = false,
  onChange,
  showValue = false,
  color = "olive",
  className,
}) {
  const [hoverRating, setHoverRating] = useState(0);
  const iconClass = SIZE_MAP[size] || SIZE_MAP.md;
  const activeValue = interactive && hoverRating > 0 ? hoverRating : Number(value) || 0;
  const activeStarClass =
    color === "gold"
      ? "fill-[#C49A36] text-[#C49A36]"
      : "fill-[#606B45] text-[#606B45]";

  if (!interactive) {
    return (
      <div className={cn("inline-flex items-center gap-1.5", className)}>
        <div
          className="inline-flex items-center gap-0.5"
          aria-label={`${activeValue.toFixed(1)} out of 5 stars`}
        >
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = activeValue >= star - 0.25;
            return (
              <Star
                key={star}
                className={cn(
                  iconClass,
                  filled
                    ? activeStarClass
                    : "fill-[#EAE6D8] text-[#EAE6D8]",
                )}
              />
            );
          })}
        </div>
        {showValue && (
          <span className="text-xs font-semibold text-[#292D22]">
            {activeValue.toFixed(1)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <div
        role="radiogroup"
        aria-label="Select star rating"
        className="inline-flex items-center gap-1"
        onMouseLeave={() => setHoverRating(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= activeValue;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={Number(value) === star}
              aria-label={`${star} star${star === 1 ? "" : "s"}`}
              onMouseEnter={() => setHoverRating(star)}
              onClick={() => onChange?.(star)}
              className="p-1 rounded-lg transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#606B45]/40 cursor-pointer"
            >
              <Star
                className={cn(
                  iconClass,
                  "transition-colors",
                  filled
                    ? activeStarClass
                    : "fill-[#EAE6D8] text-[#D7D2C0]",
                )}
              />
            </button>
          );
        })}
      </div>
      {activeValue > 0 && (
        <span className="text-xs font-semibold text-[#606B45]">
          {RATING_LABELS[Math.round(activeValue)] || ""}
        </span>
      )}
    </div>
  );
}

export default StarRating;
