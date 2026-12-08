import Link from "next/link";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

const VARIANT_CLASSES = {
  primary:
    "bg-[#606B45] hover:bg-[#414B30] text-white border border-transparent shadow-xs",
  secondary:
    "bg-[#414B30] hover:bg-[#292D22] text-white border border-transparent shadow-xs",
  dark:
    "bg-[#292D22] hover:bg-[#414B30] text-white border border-transparent shadow-xs",
  outline:
    "bg-white hover:bg-[#F7F5EC] text-[#292D22] hover:text-[#606B45] border border-[#EAE6D8] hover:border-[#606B45]",
  subtle:
    "bg-[#F7F5EC] hover:bg-[#EAE6D8] text-[#414B30] border border-[#EAE6D8]",
  ghost:
    "bg-transparent hover:bg-[#F7F5EC] text-[#77796D] hover:text-[#292D22] border border-transparent",
  danger:
    "bg-red-600 hover:bg-red-700 text-white border border-transparent shadow-xs",
  "danger-outline":
    "bg-white hover:bg-red-50 text-red-600 border border-red-200 hover:border-red-400",
  purple:
    "bg-purple-700 hover:bg-purple-800 text-white border border-transparent shadow-xs",
  "purple-outline":
    "bg-purple-50/60 hover:bg-purple-100 text-purple-800 border border-purple-200 hover:border-purple-400",
  white:
    "bg-white hover:bg-[#F7F5EC] text-[#292D22] border border-transparent shadow-xs",
};

// Unified control height scale — kept identical to Input/Select so buttons and
// form controls align perfectly when placed side by side (toolbars, forms, drawers).
const SIZE_CLASSES = {
  xs: "h-8 px-3 text-[11px] rounded-lg gap-1",
  sm: "h-9 px-3.5 text-xs rounded-xl gap-1.5",
  md: "h-10.5 px-4 text-xs sm:text-sm rounded-xl gap-2",
  lg: "h-12 px-6 text-sm rounded-xl gap-2",
  "icon-xs": "h-8 w-8 p-0 rounded-lg",
  "icon-sm": "h-9 w-9 p-0 rounded-xl",
  icon: "h-10.5 w-10.5 p-0 rounded-xl",
  "icon-lg": "h-12 w-12 p-0 rounded-xl",
};

/**
 * Global polymorphic Button primitive.
 * Renders a Next.js Link when `href` is provided, otherwise a semantic <button>.
 */
export function Button({
  children,
  variant = "primary",
  size = "md",
  type = "button",
  href,
  prefetch,
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon = null,
  rightIcon = null,
  className,
  ...props
}) {
  const isDisabled = disabled || loading;

  const classes = cn(
    "inline-flex items-center justify-center font-medium whitespace-nowrap select-none transition-all duration-150",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#606B45]/35 focus-visible:ring-offset-1",
    "active:scale-[0.985] disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed",
    VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
    SIZE_CLASSES[size] || SIZE_CLASSES.md,
    fullWidth && "w-full",
    className
  );

  const content = (
    <>
      {loading ? (
        <Spinner
          size="xs"
          className={cn(
            variant === "outline" ||
              variant === "subtle" ||
              variant === "ghost" ||
              variant === "white"
              ? "text-[#606B45]"
              : "text-current"
          )}
        />
      ) : (
        leftIcon
      )}
      {children}
      {!loading && rightIcon}
    </>
  );

  if (href && !isDisabled) {
    return (
      <Link href={href} prefetch={prefetch} className={classes} {...props}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={classes}
      {...props}
    >
      {content}
    </button>
  );
}

export default Button;
