import { cn } from "@/lib/cn";

/**
 * Global Checkbox primitive supporting standalone or labeled usage.
 */
export function Checkbox({
  id,
  label,
  description,
  className,
  labelClassName,
  disabled = false,
  ...props
}) {
  const inputEl = (
    <input
      id={id}
      type="checkbox"
      disabled={disabled}
      className={cn(
        "h-4 w-4 rounded border-[#EAE6D8] text-[#606B45] accent-[#606B45]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#606B45]/35",
        "disabled:opacity-50 disabled:cursor-not-allowed shrink-0",
        className
      )}
      {...props}
    />
  );

  if (!label && !description) {
    return inputEl;
  }

  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex items-start gap-2.5 text-xs sm:text-sm text-[#292D22] select-none",
        disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
        labelClassName
      )}
    >
      <span className="pt-0.5 flex items-center">{inputEl}</span>
      <span className="leading-snug">
        {label && <span className="font-medium block">{label}</span>}
        {description && (
          <span className="text-[11px] text-[#77796D] block mt-0.5">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export default Checkbox;
