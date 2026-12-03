"use client";

import { LoaderCircle, Search, X } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

/**
 * Standardized search input with leading search icon and optional clear button.
 */
export function SearchInput({
  value = "",
  onChange,
  onClear,
  loading = false,
  placeholder = "Search...",
  size = "md",
  className,
  wrapperClassName,
  clearLabel = "Clear search",
  ...props
}) {
  const handleClear = () => {
    if (onClear) {
      onClear();
    } else if (onChange) {
      onChange({ target: { value: "" } });
    }
  };

  return (
    <Input
      type="text"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      size={size}
      wrapperClassName={wrapperClassName}
      className={cn("bg-white", loading && value && "!pr-14", className)}
      leftIcon={<Search className="w-4 h-4 text-[#606B45]" />}
      aria-busy={loading || undefined}
      rightSlot={
        loading || value ? (
          <span className="flex items-center gap-1">
            {loading && (
              <LoaderCircle
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin text-[#606B45]"
              />
            )}
            {value && (
              <button
                type="button"
                onClick={handleClear}
                aria-label={clearLabel}
                className="p-1 rounded-full text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </span>
        ) : null
      }
      {...props}
    />
  );
}

export default SearchInput;
