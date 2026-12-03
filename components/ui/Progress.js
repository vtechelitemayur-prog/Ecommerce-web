import { cn } from "@/lib/cn";

/**
 * Accessible horizontal Progress bar primitive.
 */
export function Progress({
  value = 0,
  max = 100,
  label = "Progress",
  className,
  barClassName,
}) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (Number(value || 0) / safeMax) * 100));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(pct)}
      className={cn(
        "w-full h-2 bg-[#EAE6D8] rounded-full overflow-hidden",
        className
      )}
    >
      <div
        className={cn(
          "h-full bg-[#606B45] rounded-full transition-all duration-300",
          barClassName
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export default Progress;
