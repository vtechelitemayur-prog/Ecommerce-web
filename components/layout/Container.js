import { cn } from "@/lib/cn";

const SIZE_CLASSES = {
  sm: "max-w-2xl",
  md: "max-w-4xl",
  lg: "max-w-5xl",
  xl: "max-w-6xl",
  "2xl": "max-w-7xl",
};

/**
 * Responsive page width container.
 */
export function Container({
  children,
  size = "2xl",
  className,
  as: Component = "div",
  ...props
}) {
  return (
    <Component
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-8",
        SIZE_CLASSES[size] || SIZE_CLASSES["2xl"],
        className
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export default Container;
