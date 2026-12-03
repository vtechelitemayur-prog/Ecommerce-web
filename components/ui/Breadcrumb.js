import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Accessible Breadcrumb navigation primitive.
 * items: [{ label: string, href?: string, prefetch?: boolean }]
 */
export function Breadcrumb({ items = [], className }) {
  if (!items || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center gap-2 text-xs text-[#77796D] overflow-hidden", className)}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-2 min-w-0">
            {idx > 0 && (
              <span aria-hidden="true" className="text-[#EAE6D8] select-none shrink-0">
                /
              </span>
            )}
            {item.href && !isLast ? (
              <Link
                href={item.href}
                prefetch={item.prefetch}
                className="hover:text-[#292D22] transition-colors shrink-0"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={cn(
                  isLast ? "text-[#292D22] font-medium truncate" : "shrink-0"
                )}
              >
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export default Breadcrumb;
