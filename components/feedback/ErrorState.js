import { AlertTriangle, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/cn";

const TONE_CLASSES = {
  danger: "bg-red-50 text-red-600 border-red-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
};

/**
 * Standardized error and access-restricted card used across Storefront & Admin.
 */
export function ErrorState({
  title = "Something went wrong",
  description,
  variant = "danger",
  icon = null,
  action = null,
  centered = true,
  className,
}) {
  const DefaultIcon = variant === "warning" ? ShieldAlert : AlertTriangle;

  return (
    <div
      className={cn(
        centered && "min-h-[60vh] flex items-center justify-center px-4 py-12",
        className
      )}
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#EAE6D8] p-8 text-center shadow-sm space-y-4">
        <div
          className={cn(
            "w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto",
            TONE_CLASSES[variant] || TONE_CLASSES.danger
          )}
        >
          {icon || <DefaultIcon className="w-7 h-7" />}
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg sm:text-xl font-semibold text-[#292D22] font-heading">
            {title}
          </h2>
          {description && (
            <p className="text-xs sm:text-sm text-[#77796D] leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="flex justify-center gap-2.5 pt-1">{action}</div>}
      </div>
    </div>
  );
}

export default ErrorState;
