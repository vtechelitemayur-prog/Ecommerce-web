import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  xs: "w-6 h-6 text-[10px] rounded-lg",
  sm: "w-8 h-8 text-xs rounded-xl",
  md: "w-9 h-9 text-xs rounded-full",
  lg: "w-12 h-12 text-base rounded-2xl",
  xl: "w-16 h-16 text-2xl rounded-2xl",
};

const TONE_CLASSES = {
  primary: "bg-[#606B45] text-white",
  dark: "bg-[#414B30] text-white",
  light: "bg-[#858E69] text-white",
  subtle: "bg-[#F7F5EC] text-[#414B30] border border-[#EAE6D8]",
};

/**
 * Global Avatar primitive displaying user initials.
 */
export function Avatar({
  name = "",
  initials,
  size = "sm",
  tone = "primary",
  className,
  ...props
}) {
  const display =
    initials ||
    (name
      ? name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part.charAt(0).toUpperCase())
          .join("")
      : "U");

  return (
    <div
      aria-label={name || undefined}
      className={cn(
        "inline-flex items-center justify-center font-heading font-bold shrink-0 select-none shadow-2xs",
        SIZE_CLASSES[size] || SIZE_CLASSES.sm,
        TONE_CLASSES[tone] || TONE_CLASSES.primary,
        className
      )}
      {...props}
    >
      {display}
    </div>
  );
}

export default Avatar;
