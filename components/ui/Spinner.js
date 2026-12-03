import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  xs: "w-3.5 h-3.5",
  sm: "w-4 h-4",
  md: "w-6 h-6",
  lg: "w-8 h-8",
  xl: "w-10 h-10",
};

/**
 * Global loading spinner component.
 */
export function Spinner({ size = "md", className, label = "Loading" }) {
  return (
    <Loader2
      role="status"
      aria-label={label}
      className={cn(
        "animate-spin text-[#606B45] shrink-0",
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
    />
  );
}

export default Spinner;
