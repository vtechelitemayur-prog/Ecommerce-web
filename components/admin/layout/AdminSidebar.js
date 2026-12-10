"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Leaf,
  X,
  ShieldCheck,
  ChevronRight,
  Users,
  UserCog,
  KeyRound,
  Tag,
  Tags,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { Avatar, Badge, Button } from "@/components/ui";

export default function AdminSidebar({ isOpen, onClose }) {
  const pathname = usePathname();
  const { user, hasPermission } = useAuth();
  const landingRoute = getAdminLandingRoute(user) || "/admin";

  useEffect(() => {
    if (!isOpen || !onClose) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const navItems = [
    {
      href: "/admin",
      label: "Dashboard",
      icon: LayoutDashboard,
      exact: true,
      permission: "dashboard.view",
    },
    {
      href: "/admin/orders",
      label: "Orders Management",
      icon: ShoppingBag,
      exact: false,
      permission: "orders.view",
    },
    {
      href: "/admin/products",
      label: "Products & Catalog",
      icon: Package,
      exact: true,
      permission: "products.view",
    },
    {
      href: "/admin/categories",
      label: "Categories",
      icon: Tags,
      exact: true,
      permission: "categories.view",
    },
    {
      href: "/admin/customers",
      label: "Customers",
      icon: Users,
      exact: false,
      permission: "customers.view",
    },
    {
      href: "/admin/users",
      label: "Users Management",
      icon: UserCog,
      exact: false,
      permission: "users.view",
    },
    {
      href: "/admin/roles",
      label: "Roles Management",
      icon: ShieldCheck,
      exact: false,
      permission: "roles.view",
    },
    {
      href: "/admin/permissions",
      label: "Permissions",
      icon: KeyRound,
      exact: false,
      permission: "roles.edit",
    },
    {
      href: "/admin/coupons",
      label: "Coupon Management",
      icon: Tag,
      exact: false,
      permission: "coupons.view",
    },
    {
      href: "/admin/reviews",
      label: "Reviews Management",
      icon: MessageSquare,
      exact: false,
      permission: "reviews.view",
    },
  ];

  const isItemActive = (item) => {
    if (item.exact) return pathname === item.href;
    return pathname.startsWith(item.href);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#EAE6D8] w-64 shadow-xs select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-[#EAE6D8]">
        <Link
          href={landingRoute}
          onClick={onClose}
          className="flex items-center gap-2.5 group"
        >
          <div className="w-8 h-8 rounded-xl bg-[#414B30] text-white flex items-center justify-center font-bold shadow-xs group-hover:bg-[#606B45] transition-colors">
            <Leaf className="w-4 h-4 text-[#F7F5EC]" />
          </div>
          <div>
            <span className="font-heading font-semibold text-base text-[#292D22] tracking-tight block leading-tight">
              Mayur Poshak
            </span>
          </div>
        </Link>

        {/* Mobile close button */}
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="lg:hidden text-stone-400 hover:text-stone-700"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </Button>
        )}
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 mb-2 text-[10px] font-semibold text-stone-400 uppercase tracking-wider">
          Main Navigation
        </div>

        {navItems
          .filter((item) => hasPermission(item.permission))
          .map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  active
                    ? "bg-[#606B45] text-white shadow-2xs font-semibold"
                    : "text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${active ? "text-white" : "text-[#606B45]"}`}
                  />
                  <span>{item.label}</span>
                </div>
                {active && (
                  <ChevronRight className="w-3.5 h-3.5 text-white/70" />
                )}
              </Link>
            );
          })}
      </div>

      {/* Logged-in Account Details */}
      <div className="p-3 border-t border-[#EAE6D8] bg-[#F7F5EC]/60">
        <div className="flex items-center gap-2.5 rounded-xl border border-[#EAE6D8] bg-white p-2.5 shadow-2xs">
          <Avatar name={user?.name || "Admin"} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#292D22] leading-tight">
              {user?.name || "Admin"}
            </p>
            <p className="truncate text-[11px] text-[#77796D] leading-tight mt-0.5">
              {user?.email || "—"}
            </p>
            <div className="mt-1.5">
              <Badge variant="olive" size="xs">
                {user?.assignedRole?.name || "Staff"}
              </Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop & Sidebar */}
      {isOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={onClose}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
