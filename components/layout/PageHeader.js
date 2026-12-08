import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Container } from "./Container";

/**
 * Unified PageHeader supporting both Storefront full-bleed white header bars
 * and Admin inline section headers.
 */
export function PageHeader({
  title,
  subtitle,
  breadcrumbs = [],
  backHref,
  backLabel = "Back",
  badge = null,
  actions = null,
  variant = "storefront",
  containerSize = "2xl",
  className,
}) {
  if (variant === "admin") {
    return (
      <div
        className={cn(
          "flex flex-col sm:flex-row sm:items-end justify-between gap-4",
          className
        )}
      >
        <div className="min-w-0">
          {backHref ? (
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77796D] hover:text-[#292D22] transition-colors mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {backLabel}
            </Link>
          ) : breadcrumbs.length > 0 ? (
            <Breadcrumb items={breadcrumbs} className="mb-1.5" />
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading tracking-tight">
              {title}
            </h2>
            {badge}
          </div>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#77796D] mt-1">{subtitle}</p>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("bg-white border-b border-[#EAE6D8]", className)}>
      <Container size={containerSize} className="py-7 sm:py-9">
        {backHref ? (
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#77796D] hover:text-[#292D22] transition-colors mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {backLabel}
          </Link>
        ) : breadcrumbs.length > 0 ? (
          <Breadcrumb items={breadcrumbs} className="mb-3" />
        ) : null}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#292D22] font-heading">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="text-[#77796D] text-xs sm:text-sm mt-1">
                {subtitle}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
              {actions}
            </div>
          )}
        </div>
      </Container>
    </div>
  );
}

export default PageHeader;
