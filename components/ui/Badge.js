import { cn } from "@/lib/cn";

const VARIANT_CLASSES = {
  neutral: "bg-stone-100 text-stone-700 border-stone-200",
  subtle: "bg-[#F7F5EC] text-[#414B30] border-[#EAE6D8]",
  primary: "bg-[#606B45] text-white border-[#606B45]",
  dark: "bg-[#414B30] text-white border-[#414B30]",
  ink: "bg-[#292D22] text-white border-[#292D22]",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-700 border-red-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  purple: "bg-purple-50 text-purple-700 border-purple-200",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
};

const SIZE_CLASSES = {
  xs: "px-2 py-0.5 text-[10px]",
  sm: "px-2.5 py-0.5 text-[11px]",
  md: "px-3 py-1 text-xs",
};

/**
 * Global status and merchandising Badge primitive.
 */
export function Badge({
  children,
  variant = "subtle",
  size = "sm",
  dot = false,
  dotClassName,
  icon = null,
  className,
  ...props
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold leading-tight whitespace-nowrap",
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.subtle,
        SIZE_CLASSES[size] || SIZE_CLASSES.sm,
        className
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            "w-1.5 h-1.5 rounded-full shrink-0 bg-current",
            dotClassName
          )}
        />
      )}
      {icon}
      {children}
    </span>
  );
}

export default Badge;
