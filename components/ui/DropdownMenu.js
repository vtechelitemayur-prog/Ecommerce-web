"use client";

import {
  cloneElement,
  isValidElement,
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
} from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Accessible DropdownMenu primitive positioned with measured viewport-safe fixed coordinates
 * so menus inside overflow-x-auto tables never clip or overflow screen edges.
 * Supports ArrowUp/ArrowDown/Home/End/Escape/Tab keyboard navigation.
 */
export function DropdownMenu({
  trigger,
  items = [],
  align = "right",
  menuClassName,
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, ready: false });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const visibleItems = items.filter(Boolean);

  const getFocusableItems = useCallback(() => {
    if (!menuRef.current) return [];
    return Array.from(
      menuRef.current.querySelectorAll('[role="menuitem"]:not([disabled])')
    );
  }, []);

  const focusTrigger = useCallback(() => {
    const focusTarget =
      triggerRef.current?.querySelector("button, a, [tabindex]") ||
      triggerRef.current;
    focusTarget?.focus?.();
  }, []);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const menuEl = menuRef.current;
    if (!triggerEl || !menuEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const menuRect = menuEl.getBoundingClientRect();
    const menuWidth = menuRect.width || 192;
    const menuHeight = menuRect.height || 160;
    const margin = 8;
    const gap = 6;

    const spaceBelow = window.innerHeight - triggerRect.bottom - margin;
    const spaceAbove = triggerRect.top - margin;
    const openUpward = spaceBelow < menuHeight && spaceAbove > spaceBelow;

    const top = openUpward
      ? Math.max(margin, triggerRect.top - menuHeight - gap)
      : Math.min(
          window.innerHeight - menuHeight - margin,
          triggerRect.bottom + gap
        );

    const rawLeft =
      align === "right" ? triggerRect.right - menuWidth : triggerRect.left;
    const left = Math.max(
      margin,
      Math.min(window.innerWidth - menuWidth - margin, rawLeft)
    );

    setCoords({ top, left, ready: true });
  }, [align]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    updatePosition();
  }, [open, updatePosition, visibleItems.length]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        focusTrigger();
        return;
      }

      if (e.key === "Tab") {
        setOpen(false);
        return;
      }

      const focusable = getFocusableItems();
      if (focusable.length === 0) return;

      const currentIdx = focusable.indexOf(document.activeElement);

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = focusable[(currentIdx + 1) % focusable.length];
        next?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev =
          focusable[(currentIdx - 1 + focusable.length) % focusable.length];
        prev?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        focusable[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        focusable[focusable.length - 1]?.focus();
      }
    };

    const handleClickOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleScrollOrResize = () => updatePosition();

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open, updatePosition, focusTrigger, getFocusableItems]);

  if (visibleItems.length === 0) return null;

  const rawTrigger =
    typeof trigger === "function" ? trigger({ open }) : trigger;
  const enhancedTrigger = isValidElement(rawTrigger)
    ? cloneElement(rawTrigger, {
        "aria-haspopup": "menu",
        "aria-expanded": open,
      })
    : rawTrigger;

  const handleTriggerKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        requestAnimationFrame(() => {
          const itemsList = getFocusableItems();
          if (e.key === "ArrowUp") {
            itemsList[itemsList.length - 1]?.focus();
          } else {
            itemsList[0]?.focus();
          }
        });
      }
    }
  };

  return (
    <div className="inline-block">
      <div
        ref={triggerRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onKeyDown={handleTriggerKeyDown}
        className="inline-flex"
      >
        {enhancedTrigger}
      </div>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            visibility: coords.ready ? "visible" : "hidden",
          }}
          className={cn(
            "fixed z-[9990] w-52 max-h-[min(320px,calc(100vh-16px))] overflow-y-auto rounded-2xl bg-white border border-[#EAE6D8] shadow-lg py-1.5 animate-fade-in",
            menuClassName
          )}
        >
          {visibleItems.map((item, idx) => {
            if (item.type === "header") {
              return (
                <div
                  key={`header-${idx}`}
                  className="px-3.5 py-2 mb-1 border-b border-[#EAE6D8]"
                >
                  {item.content}
                </div>
              );
            }

            if (item.type === "divider") {
              return (
                <div
                  key={`divider-${idx}`}
                  role="separator"
                  className="my-1 border-t border-[#EAE6D8]"
                />
              );
            }

            if (item.type === "content") {
              return (
                <div key={`content-${idx}`} className={item.className}>
                  {item.content}
                </div>
              );
            }

            const itemClasses = cn(
              "w-full flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium text-left transition-colors",
              "focus-visible:outline-none focus-visible:bg-[#F7F5EC]",
              item.variant === "danger"
                ? "text-red-600 hover:bg-red-50 focus-visible:bg-red-50"
                : "text-[#292D22] hover:bg-[#F7F5EC]",
              item.selected && "bg-[#F7F5EC]/70 font-semibold text-[#414B30]",
              item.disabled && "opacity-40 pointer-events-none"
            );

            const content = (
              <>
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon && (
                    <span
                      className={cn(
                        "shrink-0",
                        item.variant === "danger"
                          ? "text-red-500"
                          : "text-[#606B45]"
                      )}
                    >
                      {item.icon}
                    </span>
                  )}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.selected && (
                  <Check className="w-3.5 h-3.5 text-[#606B45] shrink-0" />
                )}
              </>
            );

            if (item.href) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className={itemClasses}
                >
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  item.onClick?.();
                }}
                className={itemClasses}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DropdownMenu;
