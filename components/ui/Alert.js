import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";
import { cn } from "@/lib/cn";

const VARIANT_CONFIG = {
  error: {
    container: "bg-red-50 border-red-200 text-red-800",
    iconColor: "text-red-600",
    Icon: AlertCircle,
    role: "alert",
  },
  warning: {
    container: "bg-amber-50 border-amber-200 text-amber-900",
    iconColor: "text-amber-700",
    Icon: AlertTriangle,
    role: "alert",
  },
  success: {
    container: "bg-emerald-50 border-emerald-200 text-emerald-900",
    iconColor: "text-emerald-700",
    Icon: CheckCircle2,
    role: "status",
  },
  info: {
    container: "bg-blue-50 border-blue-200 text-blue-900",
    iconColor: "text-blue-700",
    Icon: Info,
    role: "status",
  },
  purple: {
    container: "bg-purple-50 border-purple-200 text-purple-900",
    iconColor: "text-purple-700",
    Icon: Info,
    role: "status",
  },
  neutral: {
    container: "bg-[#F7F5EC] border-[#EAE6D8] text-[#292D22]",
    iconColor: "text-[#606B45]",
    Icon: Info,
    role: "status",
  },
};

/**
 * Global Alert banner primitive for inline errors, warnings, and notices.
 */
export function Alert({
  variant = "info",
  title,
  children,
  icon: CustomIcon = null,
  action = null,
  className,
  ...props
}) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const DefaultIcon = cfg.Icon;

  return (
    <div
      role={cfg.role}
      className={cn(
        "rounded-xl border p-3.5 text-xs flex items-start gap-2.5 animate-fade-in",
        cfg.container,
        className
      )}
      {...props}
    >
      <span className={cn("shrink-0 mt-0.5", cfg.iconColor)}>
        {CustomIcon || <DefaultIcon className="w-4 h-4" />}
      </span>
      <div className="flex-1 min-w-0 space-y-1">
        {title && <p className="font-semibold leading-snug">{title}</p>}
        <div className="leading-relaxed">{children}</div>
        {action && <div className="pt-1">{action}</div>}
      </div>
    </div>
  );
}

export default Alert;
