"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart2, History, Tag } from "lucide-react";

const TABS = [
  { href: "/admin/coupons", label: "All Coupons", Icon: Tag },
  {
    href: "/admin/coupons/redemptions",
    label: "Redemptions",
    Icon: History,
  },
  {
    href: "/admin/coupons/analytics",
    label: "Analytics",
    Icon: BarChart2,
  },
];

export default function CouponSectionTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Coupon management sections"
      className="w-full overflow-x-auto sm:w-fit"
    >
      <div className="grid min-w-[320px] grid-cols-3 gap-1 rounded-xl border border-[#EAE6D8] bg-[#F0EEE5] p-1 sm:inline-grid sm:min-w-0">
        {TABS.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-colors duration-200 sm:px-4 sm:text-xs ${
                active
                  ? "bg-[#606B45] text-white shadow-sm"
                  : "text-[#77796D] hover:bg-white/80 hover:text-[#292D22]"
              }`}
            >
              <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
