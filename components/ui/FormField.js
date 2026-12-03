import { cn } from "@/lib/cn";
import { Label } from "./Label";

/**
 * Standardized form field wrapper providing consistent Label,
 * required marker, helper text, and validation error messaging.
 */
export function FormField({
  label,
  htmlFor,
  required = false,
  error = "",
  hint = "",
  labelRight = null,
  className,
  children,
}) {
  return (
    <div className={cn("space-y-1", className)}>
      {(label || labelRight) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <Label htmlFor={htmlFor} required={required} className="mb-0.5">
              {label}
            </Label>
          )}
          {labelRight}
        </div>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-[11px] text-red-600 font-medium mt-1">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-[#77796D] mt-1">{hint}</p>
      ) : null}
    </div>
  );
}

export default FormField;
