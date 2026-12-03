"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Global Tabs bar primitive supporting pill and admin-panel styles
 * with optional count badges and WAI-ARIA keyboard navigation.
 */
export function Tabs({
  items = [],
  value,
  onChange,
  variant = "pill",
  disabled = false,
  className,
}) {
  const tabRefs = useRef(new Map());

  useEffect(() => {
    const activeEl = tabRefs.current.get(value);
    activeEl?.scrollIntoView?.({
      block: "nearest",
      inline: "nearest",
      behavior: "smooth",
    });
  }, [value]);

  const handleKeyDown = (event, currentIndex) => {
    if (disabled || items.length === 0) return;

    const enabledIndices = items
      .map((item, idx) => (item.disabled ? -1 : idx))
      .filter((idx) => idx !== -1);
    if (enabledIndices.length === 0) return;

    let nextIndex = null;
    if (event.key === "ArrowRight") {
      const pos = enabledIndices.indexOf(currentIndex);
      nextIndex = enabledIndices[(pos + 1) % enabledIndices.length];
    } else if (event.key === "ArrowLeft") {
      const pos = enabledIndices.indexOf(currentIndex);
      nextIndex =
        enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
    } else if (event.key === "Home") {
      nextIndex = enabledIndices[0];
    } else if (event.key === "End") {
      nextIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const targetItem = items[nextIndex];
    if (targetItem) {
      tabRefs.current.get(targetItem.id)?.focus();
      onChange?.(targetItem.id);
    }
  };

  return (
    <div
      role="tablist"
      aria-orientation="horizontal"
      className={cn(
        "flex items-center gap-1.5 overflow-x-auto scrollbar-hide",
        className
      )}
    >
      {items.map((item, index) => {
        const active = value === item.id;
        const isTabDisabled = disabled || item.disabled;
        return (
          <button
            key={item.id}
            ref={(el) => {
              if (el) tabRefs.current.set(item.id, el);
              else tabRefs.current.delete(item.id);
            }}
            type="button"
            role="tab"
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            disabled={isTabDisabled}
            onClick={() => {
              if (!isTabDisabled && item.id !== value) {
                onChange?.(item.id);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "shrink-0 inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#606B45]/35",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              variant === "pill"
                ? cn(
                    "px-3.5 py-1.5 rounded-full border",
                    active
                      ? "bg-[#606B45] text-white border-[#606B45] shadow-2xs"
                      : "bg-white text-[#77796D] border-[#EAE6D8] hover:border-[#606B45] hover:text-[#292D22]"
                  )
                : cn(
                    "px-3 py-1.5 rounded-xl",
                    active
                      ? "bg-[#606B45] text-white shadow-2xs"
                      : "text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC]"
                  )
            )}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={cn(
                  "text-[10px] px-1.5 py-0.5 rounded-md font-semibold leading-none",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-[#F7F5EC] text-[#77796D]"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
