import { cn } from "@/lib/cn";

const VARIANT_CLASSES = {
  default: "bg-white border border-[#EAE6D8] shadow-2xs",
  interactive:
    "bg-white border border-[#EAE6D8] shadow-2xs transition-all duration-200 hover:border-[#858E69]/60 hover:shadow-md",
  subtle: "bg-[#F7F5EC]/70 border border-[#EAE6D8]",
  dark: "bg-[#414B30] text-white border border-[#606B45]/40 shadow-md",
};

const PADDING_CLASSES = {
  none: "",
  sm: "p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

const RADIUS_CLASSES = {
  lg: "rounded-2xl",
  xl: "rounded-3xl",
};

/**
 * Global Card surface container and subcomponents.
 */
export function Card({
  children,
  variant = "default",
  padding = "md",
  radius = "lg",
  as: Component = "div",
  className,
  ...props
}) {
  return (
    <Component
      className={cn(
        RADIUS_CLASSES[radius] || RADIUS_CLASSES.lg,
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.default,
        PADDING_CLASSES[padding] ?? PADDING_CLASSES.md,
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardHeader({ children, className, ...props }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 pb-4 border-b border-[#EAE6D8]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  children,
  as: Component = "h2",
  className,
  ...props
}) {
  return (
    <Component
      className={cn(
        "text-base font-semibold text-[#292D22] font-heading flex items-center gap-2",
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardDescription({ children, className, ...props }) {
  return (
    <p className={cn("text-xs text-[#77796D]", className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ children, className, ...props }) {
  return (
    <div className={cn("pt-4", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className, ...props }) {
  return (
    <div
      className={cn(
        "pt-4 mt-4 border-t border-[#EAE6D8] flex items-center justify-between gap-3",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export default Card;
