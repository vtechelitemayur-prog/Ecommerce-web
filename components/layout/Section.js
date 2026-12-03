import { cn } from "@/lib/cn";
import { Container } from "./Container";

const SURFACE_CLASSES = {
  transparent: "",
  white: "bg-white border-y border-[#EAE6D8]",
  dark: "bg-[#414B30] text-white border-t border-[#606B45]/40",
};

/**
 * Global storefront Section wrapper with optional eyebrow, title, and header action.
 */
export function Section({
  id,
  eyebrow,
  title,
  subtitle,
  action = null,
  align = "left",
  surface = "transparent",
  containerSize = "2xl",
  className,
  innerClassName,
  children,
}) {
  return (
    <section
      id={id}
      className={cn(
        "py-14 sm:py-20",
        SURFACE_CLASSES[surface] || SURFACE_CLASSES.transparent,
        className
      )}
    >
      <Container size={containerSize} className={innerClassName}>
        {(eyebrow || title || action) && (
          <div
            className={cn(
              "mb-8 sm:mb-12",
              align === "center"
                ? "text-center max-w-xl mx-auto"
                : "flex flex-col sm:flex-row sm:items-end justify-between gap-4"
            )}
          >
            <div>
              {eyebrow && (
                <span className="text-xs uppercase tracking-wider font-semibold text-[#858E69] block mb-1">
                  {eyebrow}
                </span>
              )}
              {title && (
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-[#77796D] text-xs sm:text-sm mt-2">
                  {subtitle}
                </p>
              )}
            </div>
            {action && align !== "center" && (
              <div className="self-start sm:self-auto">{action}</div>
            )}
          </div>
        )}
        {children}
      </Container>
    </section>
  );
}

export default Section;
