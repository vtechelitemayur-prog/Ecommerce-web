import { cn } from "@/lib/cn";

/**
 * Standardized empty state display for lists, tables, cart, wishlist, and search.
 */
export function EmptyState({
  icon,
  title,
  description,
  action = null,
  bordered = true,
  className,
}) {
  return (
    <div
      className={cn(
        "text-center py-14 px-5 flex flex-col items-center justify-center",
        bordered && "bg-white rounded-3xl border border-[#EAE6D8] shadow-2xs",
        className
      )}
    >
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-[#F7F5EC] border border-[#EAE6D8] text-[#858E69] flex items-center justify-center mb-4">
          {icon}
        </div>
      )}
      {title && (
        <h3 className="text-base sm:text-lg font-semibold text-[#292D22] font-heading mb-1.5">
          {title}
        </h3>
      )}
      {description && (
        <p className="text-xs sm:text-sm text-[#77796D] max-w-sm mx-auto leading-relaxed mb-5">
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}

export default EmptyState;
