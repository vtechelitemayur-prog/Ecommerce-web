"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { Avatar, Badge, Button, DropdownMenu } from "@/components/ui";

export default function AdminHeader({ onMenuClick }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, isLoggingOut } = useAuth();
  const landingRoute = getAdminLandingRoute(user) || "/admin";
  const [signOutStarted, setSignOutStarted] = useState(false);

  const getPageTitle = () => {
    if (pathname === "/admin") return "Dashboard Overview";
    if (pathname.startsWith("/admin/change-password")) return "Set Your Password";
    if (pathname.startsWith("/admin/orders/")) return "Order Details";
    if (pathname.startsWith("/admin/orders")) return "Orders Management";
    if (pathname.startsWith("/admin/customers")) return "Customer Management";
    if (pathname.startsWith("/admin/users")) return "Users Management";
    if (pathname.startsWith("/admin/permissions")) return "Permission Registry";
    if (pathname.startsWith("/admin/roles")) return "Roles Management";
    if (pathname.startsWith("/admin/products/add")) return "Add New Product";
    if (pathname.startsWith("/admin/products/edit/")) return "Edit Product";
    if (pathname.startsWith("/admin/products")) return "Product Catalog & Inventory";
    if (pathname.startsWith("/admin/reviews/analytics")) return "Review Analytics";
    if (pathname.startsWith("/admin/reviews")) return "Reviews Management";
    return "Administration";
  };

  const getParentBreadcrumb = () => {
    if (pathname.startsWith("/admin/orders/")) {
      return { href: "/admin/orders", label: "Orders" };
    }
    if (
      pathname.startsWith("/admin/products/add") ||
      pathname.startsWith("/admin/products/edit/")
    ) {
      return { href: "/admin/products", label: "Products" };
    }
    if (pathname.startsWith("/admin/reviews/analytics")) {
      return { href: "/admin/reviews", label: "Reviews" };
    }
    return null;
  };

  const parentBreadcrumb = getParentBreadcrumb();

  const handleSignOut = async () => {
    if (signOutStarted || isLoggingOut) return;
    setSignOutStarted(true);

    try {
      await logout();
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  };

  const profileMenuItems = [
    {
      type: "header",
      content: (
        <div className="space-y-1">
          <p className="truncate text-xs font-semibold text-[#292D22]">
            {user?.name || "Admin"}
          </p>
          <p className="truncate text-[11px] text-[#77796D]">
            {user?.email || "—"}
          </p>
          <div className="pt-0.5">
            <Badge variant="olive" size="xs">
              {user?.assignedRole?.name || "Staff"}
            </Badge>
          </div>
        </div>
      ),
    },
    {
      label: signOutStarted || isLoggingOut ? "Signing out..." : "Sign out",
      icon: <LogOut className="w-3.5 h-3.5" />,
      variant: "danger",
      disabled: signOutStarted || isLoggingOut,
      onClick: handleSignOut,
    },
  ];

  return (
    <header className="h-16 bg-white border-b border-[#EAE6D8] sticky top-0 z-20 px-4 sm:px-6 lg:px-8 flex items-center justify-between shadow-2xs">
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile menu hamburger toggle */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onMenuClick}
          className="lg:hidden text-stone-600 hover:text-stone-900"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-5 h-5" />
        </Button>

        {/* Dynamic Page Title & Breadcrumb */}
        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-stone-400 font-medium">
            <Link href={landingRoute} className="hover:text-[#606B45]">
              Admin
            </Link>
            <span>/</span>
            {parentBreadcrumb ? (
              <>
                <Link
                  href={parentBreadcrumb.href}
                  className="hover:text-[#606B45]"
                >
                  {parentBreadcrumb.label}
                </Link>
                <span>/</span>
                <span className="text-stone-700">{getPageTitle()}</span>
              </>
            ) : (
              <span className="text-stone-700">{getPageTitle()}</span>
            )}
          </div>
          <h1 className="truncate text-base sm:text-lg font-heading font-semibold text-[#2C331E] leading-tight">
            {getPageTitle()}
          </h1>
        </div>
      </div>

      {/* Right User Profile Menu */}
      <div className="flex items-center shrink-0">
        <DropdownMenu
          align="right"
          menuClassName="w-60"
          items={profileMenuItems}
          trigger={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-2 pl-1.5 pr-2.5 h-10 rounded-xl hover:bg-[#F7F5EC]"
              aria-label="Open user profile menu"
            >
              <Avatar name={user?.name || "Admin"} size="sm" />
              {/* <span className="hidden min-w-0 text-left sm:flex sm:flex-col">
                <span className="max-w-[160px] truncate text-xs font-semibold text-[#292D22]">
                  {user?.name || "Admin"}
                </span>
                {user?.email && (
                  <span className="max-w-[180px] truncate text-[10px] text-[#77796D]">
                    {user.email}
                  </span>
                )}
              </span> */}
              <ChevronDown className="w-3.5 h-3.5 text-[#77796D]" />
            </Button>
          }
        />
      </div>
    </header>
  );
}
