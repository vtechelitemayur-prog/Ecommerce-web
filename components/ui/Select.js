import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

const SIZE_CLASSES = {
  xs: "h-8 pl-2.5 pr-7 text-xs rounded-lg",
  sm: "h-9 pl-3 pr-8 text-xs rounded-xl",
  md: "h-10.5 pl-3.5 pr-9 text-xs sm:text-sm rounded-xl",
  lg: "h-11.5 pl-4 pr-10 text-sm rounded-xl",
};

/**
 * Global Select primitive with custom chevron, loading indicator, and consistent height.
 */
export function Select({
  children,
  size = "md",
  error = false,
  loading = false,
  className,
  wrapperClassName,
  disabled = false,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <div className={cn("relative", wrapperClassName)}>
      <select
        disabled={isDisabled}
        aria-invalid={error ? true : undefined}
        aria-busy={loading || undefined}
        className={cn(
          "w-full appearance-none bg-white border border-[#EAE6D8] text-[#292D22] font-medium",
          "outline-none transition-all duration-150 hover:border-[#858E69]",
          "focus:border-[#606B45] focus:ring-3 focus:ring-[#606B45]/12",
          "disabled:opacity-60 disabled:cursor-not-allowed",
          SIZE_CLASSES[size] || SIZE_CLASSES.md,
          error &&
            "border-red-400 focus:border-red-500 focus:ring-red-500/15",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center text-[#77796D]">
        {loading ? (
          <Spinner size="xs" label="Updating" />
        ) : (
          <ChevronDown aria-hidden="true" className="w-4 h-4" />
        )}
      </span>
    </div>
  );
}

export default Select;
