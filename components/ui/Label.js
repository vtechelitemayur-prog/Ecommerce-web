import { cn } from "@/lib/cn";

/**
 * Global form Label primitive with optional required indicator.
 */
export function Label({
  children,
  htmlFor,
  required = false,
  disabled = false,
  className,
  ...props
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "block text-xs font-medium text-[#292D22] mb-1.5",
        disabled && "opacity-60 cursor-not-allowed",
        className
      )}
      {...props}
    >
      {children}
      {required && (
        <span aria-hidden="true" className="text-red-600 ml-0.5">
          *
        </span>
      )}
    </label>
  );
}

export default Label;
