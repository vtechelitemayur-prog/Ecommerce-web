import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/**
 * Standardized form action bar (Cancel + Primary Submit).
 */
export function FormActions({
  onCancel,
  cancelHref,
  cancelLabel = "Cancel",
  submitLabel = "Save changes",
  submitVariant = "primary",
  isSubmitting = false,
  submitDisabled = false,
  showCancel = true,
  className,
}) {
  return (
    <div className={cn("flex items-center justify-end gap-2.5 pt-2", className)}>
      {showCancel && (
        <Button
          variant="outline"
          href={cancelHref}
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {cancelLabel}
        </Button>
      )}
      <Button
        type="submit"
        variant={submitVariant}
        loading={isSubmitting}
        disabled={submitDisabled}
      >
        {submitLabel}
      </Button>
    </div>
  );
}

export default FormActions;
