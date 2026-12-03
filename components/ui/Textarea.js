import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  sm: "px-3 py-2 text-xs rounded-xl",
  md: "px-3.5 py-2.5 text-sm rounded-xl",
};

/**
 * Global Textarea primitive with consistent padding, focus ring, and error state.
 */
export function Textarea({
  size = "md",
  rows = 3,
  error = false,
  className,
  disabled = false,
  ...props
}) {
  return (
    <textarea
      rows={rows}
      disabled={disabled}
      aria-invalid={error ? true : undefined}
      className={cn(
        "w-full bg-[#F7F5EC] border border-[#EAE6D8] text-[#292D22] placeholder-[#77796D]",
        "outline-none transition-all duration-150 leading-relaxed resize-y",
        "focus:bg-white focus:border-[#606B45] focus:ring-3 focus:ring-[#606B45]/12",
        "disabled:opacity-60 disabled:cursor-not-allowed",
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        error &&
          "border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-red-500/15",
        className
      )}
      {...props}
    />
  );
}

export default Textarea;
