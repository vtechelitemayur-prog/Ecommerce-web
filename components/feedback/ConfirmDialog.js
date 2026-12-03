"use client";

import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";

/**
 * Standardized confirmation dialog replacing ad-hoc delete modals and window.confirm().
 */
export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm action",
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  icon = null,
  isLoading = false,
  children = null,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? undefined : onClose}
      size="sm"
      hideCloseButton
      closeOnBackdrop={!isLoading}
    >
      <div className="text-center space-y-4">
        <div
          className={
            variant === "danger"
              ? "w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center mx-auto"
              : "w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto"
          }
        >
          {icon || <AlertTriangle className="w-6 h-6" />}
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold text-[#292D22] font-heading">
            {title}
          </h3>
          {description && (
            <p className="text-xs text-[#77796D] leading-relaxed">
              {description}
            </p>
          )}
        </div>

        {children && <div className="text-left">{children}</div>}

        <div className="flex gap-2.5 pt-2">
          <Button
            variant="outline"
            fullWidth
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            fullWidth
            onClick={onConfirm}
            loading={isLoading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
