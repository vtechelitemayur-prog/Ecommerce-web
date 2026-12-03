import { cn } from "@/lib/cn";
import { Spinner } from "@/components/ui/Spinner";

/**
 * Standardized loading state for full-page or card-inline async fetches.
 */
export function LoadingState({
  message = "Loading...",
  fullScreen = false,
  className,
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center px-4",
        fullScreen
          ? "min-h-screen bg-[#F7F5EC]"
          : "min-h-[45vh] py-16 bg-transparent",
        className
      )}
    >
      <Spinner size="lg" label={message} className="mb-3" />
      {message && (
        <p className="text-xs sm:text-sm font-medium text-[#77796D]">
          {message}
        </p>
      )}
    </div>
  );
}

export default LoadingState;
