"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-3xl",
};

/**
 * Global accessible Modal dialog primitive.
 * Handles Escape key closing, backdrop click, body scroll lock, focus restoration,
 * and scrollable overflow body.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  icon = null,
  size = "md",
  children,
  footer = null,
  hideCloseButton = false,
  closeOnBackdrop = true,
  className,
  headerClassName,
  bodyClassName,
}) {
  const dialogRef = useRef(null);
  const previousActiveRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    previousActiveRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const frameId = requestAnimationFrame(() => {
      if (
        dialogRef.current &&
        !dialogRef.current.contains(document.activeElement)
      ) {
        dialogRef.current.focus();
      }
    });

    const handleKeyDown = (e) => {
      if (e.key === "Escape" && onCloseRef.current) {
        onCloseRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelAnimationFrame(frameId);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousActiveRef.current?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 animate-fade-in">
      <div
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
        className="absolute inset-0 bg-[#292D22]/60 backdrop-blur-xs"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : "Dialog"}
        className={cn(
          "relative z-10 w-full bg-white rounded-3xl border border-[#EAE6D8] shadow-2xl overflow-hidden animate-slide-up flex flex-col max-h-[88vh] focus:outline-none",
          SIZE_CLASSES[size] || SIZE_CLASSES.md,
          className
        )}
      >
        {(title || !hideCloseButton) && (
          <div
            className={cn(
              "flex items-center justify-between gap-3 px-6 py-4 border-b border-[#EAE6D8] bg-[#F7F5EC]/60 shrink-0",
              headerClassName
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {icon}
              <div className="min-w-0">
                {title && (
                  <h2 className="text-base font-semibold text-[#292D22] font-heading truncate">
                    {title}
                  </h2>
                )}
                {description && (
                  <p className="text-xs text-[#77796D] mt-0.5">{description}</p>
                )}
              </div>
            </div>

            {!hideCloseButton && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="w-8 h-8 rounded-full bg-white border border-[#EAE6D8] flex items-center justify-center text-[#77796D] hover:text-[#292D22] hover:border-[#606B45] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <div className={cn("flex-1 overflow-y-auto p-6", bodyClassName)}>
          {children}
        </div>

        {footer && (
          <div className="px-6 py-4 border-t border-[#EAE6D8] bg-[#F7F5EC]/50 flex items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export default Modal;
