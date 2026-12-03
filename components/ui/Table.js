import { cn } from "@/lib/cn";

/**
 * Semantic Table primitives shared across Admin & Storefront views.
 */
export function Table({ children, className, containerClassName, ...props }) {
  return (
    <div className={cn("overflow-x-auto w-full", containerClassName)}>
      <table
        className={cn("w-full text-left text-xs border-collapse", className)}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ children, className, ...props }) {
  return (
    <thead
      className={cn(
        "bg-[#F7F5EC]/80 border-b border-[#EAE6D8] text-[10px] sm:text-[11px] font-semibold text-[#77796D] uppercase tracking-wider",
        className
      )}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({ children, className, ...props }) {
  return (
    <tbody className={cn("divide-y divide-[#EAE6D8]/70", className)} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({ children, className, interactive = true, ...props }) {
  return (
    <tr
      className={cn(
        interactive && "hover:bg-[#F7F5EC]/40 transition-colors",
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHead({ children, className, ...props }) {
  return (
    <th scope="col" className={cn("py-3 px-4 font-semibold", className)} {...props}>
      {children}
    </th>
  );
}

export function TableCell({ children, className, ...props }) {
  return (
    <td className={cn("py-3.5 px-4 align-middle", className)} {...props}>
      {children}
    </td>
  );
}

export default Table;
