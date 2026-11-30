"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Package,
  ShoppingBag,
  ExternalLink,
  ShieldCheck,
  LogOut,
  Leaf,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function AdminNav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const links = [
    {
      href: "/admin/orders",
      label: "Orders Management",
      icon: ShoppingBag,
      isActive: pathname.startsWith("/admin/orders"),
    },
    {
      href: "/admin/products",
      label: "Products & Catalog",
      icon: Package,
      isActive: pathname.startsWith("/admin/products"),
    },
  ];

  return (
    <nav className="bg-white border-b border-[#EAE6D8] sticky top-0 z-40 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand + Portal Label */}
          <div className="flex items-center gap-6">
            <Link
              href="/admin/orders"
              className="flex items-center gap-2.5 group"
            >
              <div className="w-8 h-8 rounded-xl bg-[#414B30] text-white flex items-center justify-center font-bold shadow-xs">
                <Leaf className="w-4 h-4 text-[#F7F5EC]" />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-heading font-semibold text-base text-[#292D22] tracking-tight">
                  Mayur Poshak
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-[#F7F5EC] border border-[#EAE6D8] text-[#606B45] px-2 py-0.5 rounded-full">
                  Admin
                </span>
              </div>
            </Link>

            {/* Navigation Tabs */}
            <div className="hidden sm:flex items-center gap-1.5 pl-4 border-l border-[#EAE6D8]">
              {links.map(({ href, label, icon: Icon, isActive }) => (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-[#606B45] text-white shadow-2xs"
                      : "text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </Link>
              ))}
            </div>
          </div>

          {/* Right Action Items */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EAE6D8] hover:border-[#858E69] text-[#77796D] hover:text-[#292D22] bg-[#F7F5EC]/60 hover:bg-[#F7F5EC] text-xs font-medium transition-colors"
              title="Open customer storefront in a new tab"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#606B45]" />
              Storefront
            </Link>

            {user && (
              <div className="flex items-center gap-2 pl-3 border-l border-[#EAE6D8]">
                <div className="hidden md:block text-right">
                  <p className="text-xs font-semibold text-[#292D22] leading-none truncate max-w-[120px]">
                    {user.name}
                  </p>
                  <span className="text-[10px] text-[#77796D] leading-tight block mt-0.5">
                    Administrator
                  </span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="p-2 text-[#77796D] hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors border border-transparent hover:border-red-200"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Nav Tabs */}
        <div className="flex sm:hidden items-center gap-2 py-2 border-t border-[#F7F5EC] overflow-x-auto">
          {links.map(({ href, label, icon: Icon, isActive }) => (
            <Link
              key={href}
              href={href}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                isActive
                  ? "bg-[#606B45] text-white"
                  : "text-[#77796D] bg-[#F7F5EC]"
              }`}
            >
              <Icon className="w-3 h-3" />
              {label}
            </Link>
          ))}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#77796D] bg-[#F7F5EC] whitespace-nowrap ml-auto"
          >
            <ExternalLink className="w-3 h-3" />
            Store
          </Link>
        </div>
      </div>
    </nav>
  );
}
