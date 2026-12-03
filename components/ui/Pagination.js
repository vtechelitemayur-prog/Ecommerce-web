"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push("ellipsis-start");
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push("ellipsis-end");
  pages.push(totalPages);

  return pages;
}

/**
 * Unified Pagination bar used across Admin tables and lists.
 */
export function Pagination({
  page = 1,
  totalPages = 1,
  totalItems,
  pageSize,
  itemLabel = "items",
  onPageChange,
  disabled = false,
  className,
}) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.min(Math.max(1, page || 1), safeTotalPages);
  const pageNumbers = buildPageNumbers(safePage, safeTotalPages);

  const hasRange =
    typeof pageSize === "number" &&
    pageSize > 0 &&
    typeof totalItems === "number" &&
    totalItems > 0;
  const startItem = hasRange ? (safePage - 1) * pageSize + 1 : 0;
  const endItem = hasRange ? Math.min(totalItems, safePage * pageSize) : 0;

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "px-5 py-3.5 border-t border-[#EAE6D8] bg-[#F7F5EC]/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#77796D]",
        className
      )}
    >
      <div>
        {hasRange ? (
          <>
            Showing{" "}
            <strong className="text-[#292D22]">
              {startItem}–{endItem}
            </strong>{" "}
            of <strong className="text-[#292D22]">{totalItems}</strong>{" "}
            {itemLabel}
          </>
        ) : (
          <>
            Page <strong className="text-[#292D22]">{safePage}</strong> of{" "}
            <strong className="text-[#292D22]">{safeTotalPages}</strong>
            {totalItems !== undefined && (
              <span>
                {" "}
                ({totalItems} {itemLabel})
              </span>
            )}
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <Button
          variant="outline"
          size="xs"
          disabled={disabled || safePage <= 1}
          onClick={() => onPageChange?.(Math.max(1, safePage - 1))}
          leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
          aria-label="Previous page"
        >
          Previous
        </Button>

        {safeTotalPages > 1 && (
          <div className="hidden sm:flex items-center gap-1">
            {pageNumbers.map((item) =>
              typeof item === "string" ? (
                <span
                  key={item}
                  aria-hidden="true"
                  className="px-1.5 text-[#77796D] select-none"
                >
                  …
                </span>
              ) : (
                <Button
                  key={item}
                  variant={item === safePage ? "primary" : "ghost"}
                  size="icon-xs"
                  disabled={disabled}
                  aria-label={`Page ${item}`}
                  aria-current={item === safePage ? "page" : undefined}
                  onClick={() => {
                    if (item !== safePage) onPageChange?.(item);
                  }}
                >
                  {item}
                </Button>
              )
            )}
          </div>
        )}

        <Button
          variant="outline"
          size="xs"
          disabled={disabled || safePage >= safeTotalPages}
          onClick={() =>
            onPageChange?.(Math.min(safeTotalPages, safePage + 1))
          }
          rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
          aria-label="Next page"
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

export default Pagination;
