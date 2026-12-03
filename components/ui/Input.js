import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  sm: "h-9 px-3 text-xs rounded-xl",
  md: "h-10.5 px-3.5 text-sm rounded-xl",
  lg: "h-12 px-4 text-sm rounded-xl",
};

/**
 * Global Input primitive supporting controlled & uncontrolled modes,
 * sizes, error states, and left/right icon slots.
 */
export function Input({
  type = "text",
  size = "md",
  error = false,
  leftIcon = null,
  rightSlot = null,
  className,
  wrapperClassName,
  disabled = false,
  ...props
}) {
  const inputElement = (
    <input
      type={type}
      disabled={disabled}
      aria-invalid={error ? true : undefined}
      className={cn(
        "w-full bg-[#F7F5EC] border border-[#EAE6D8] text-[#292D22] placeholder-[#77796D]",
        "outline-none transition-all duration-150",
        "focus:bg-white focus:border-[#606B45] focus:ring-3 focus:ring-[#606B45]/12",
        "disabled:opacity-60 disabled:cursor-not-allowed",
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        leftIcon && "pl-10",
        rightSlot && "pr-10",
        error &&
          "border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-red-500/15",
        className,
      )}
      {...props}
    />
  );

  if (!leftIcon && !rightSlot) {
    return inputElement;
  }

  return (
    <div className={cn("relative flex items-center", wrapperClassName)}>
      {leftIcon && (
        <span className="pointer-events-none absolute left-3.5 text-[#77796D] flex items-center">
          {leftIcon}
        </span>
      )}
      {inputElement}
      {rightSlot && (
        <span className="absolute right-2.5 flex items-center">
          {rightSlot}
        </span>
      )}
    </div>
  );
}

export default Input;
