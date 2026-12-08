"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  Search,
  User as UserIcon,
  Menu,
  X,
  Leaf,
  Heart,
  LogOut,
  ShieldCheck,
  Package,
  MessageSquare,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import AutoSearch from "@/components/products/AutoSearch";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { Avatar, Badge } from "@/components/ui";

export default function Header() {
  const { cartCount, wishlistCount, openCheckout, openWishlist } = useCart();
  const { user, isAuthenticated, logout, isAdmin, hasPermission } = useAuth();
  const adminLandingRoute = getAdminLandingRoute(user) || "/admin";
  const pathname = usePathname();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [hash, setHash] = useState("");

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus automatically on route navigation
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsUserMenuOpen(false);
    setIsSearchOpen(false);
  }, [pathname]);

  // Track the URL hash so in-page anchors (e.g. /#about) highlight the right tab
  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  // Lock body scroll when mobile side drawer is open & close on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsMobileMenuOpen(false);
        setIsUserMenuOpen(false);
        setIsSearchOpen(false);
      }
    };

    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/products", label: "Shop All" },
    { href: "/cart", label: "Bag" },
    { href: "/#about", label: "About" },
  ];

  // Instant hash update on click (pushState does not fire "hashchange")
  const syncHashFromHref = (href) => {
    const index = href.indexOf("#");
    setHash(index >= 0 ? href.slice(index) : "");
  };

  const isLinkActive = (href) => {
    const hashIndex = href.indexOf("#");
    const targetPath = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
    const targetHash = hashIndex >= 0 ? href.slice(hashIndex) : "";

    if (targetPath === "/") return pathname === "/" && hash === targetHash;
    if (targetPath === "/products")
      return pathname === "/products" || pathname.startsWith("/products/");
    if (targetPath === "/cart") return pathname === "/cart";
    return false;
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? "bg-white/95 backdrop-blur-md shadow-sm border-b border-[#EAE6D8]"
            : "bg-[#F7F5EC]/95 backdrop-blur-md border-b border-[#EAE6D8]/70"
        }`}
      >
        {/* Top announcement bar */}
        <div className="bg-[#414B30] text-[#F7F5EC] text-center text-[10px] sm:text-xs h-8 flex items-center justify-center px-3 tracking-wide sm:tracking-wider font-medium">
          <span className="truncate">
            FREE SHIPPING OVER $150 &nbsp;•&nbsp; CODE:{" "}
            <span className="text-white font-semibold underline decoration-[#858E69] underline-offset-2">
              OLIVE15
            </span>
          </span>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
            {/* Brand Logo */}
            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-2.5 group shrink-0 min-w-0"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 bg-[#606B45] rounded-xl flex items-center justify-center group-hover:bg-[#414B30] transition-colors shadow-xs shrink-0">
                <Leaf className="w-4 h-4 text-white" />
              </div>
              <span className="font-heading text-[#292D22] font-semibold text-base sm:text-xl tracking-tight whitespace-nowrap">
                Mayur<span className="text-[#606B45]"> Poshak</span>
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-1 bg-white/70 border border-[#EAE6D8] rounded-full px-2 py-1">
              {navLinks.map((link) => {
                const isActive = isLinkActive(link.href);
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => {
                      setIsSearchOpen(false);
                      syncHashFromHref(link.href);
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition-all ${
                      isActive
                        ? "bg-[#606B45] text-white shadow-xs"
                        : "text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC]"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right Actions */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Search trigger button */}
              <button
                type="button"
                onClick={() => setIsSearchOpen(!isSearchOpen)}
                aria-label="Search products"
                className="flex items-center gap-2 p-2 sm:px-3.5 sm:py-2 text-[#77796D] hover:text-[#292D22] bg-white/80 hover:bg-white border border-[#EAE6D8] hover:border-[#858E69] rounded-xl transition-all text-xs"
              >
                <Search className="w-4 h-4 text-[#606B45]" />
                <span className="hidden md:inline font-normal">Search</span>
                <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-[#77796D] bg-[#F7F5EC] border border-[#EAE6D8] rounded">
                  ⌘K
                </kbd>
              </button>

              {/* Wishlist Trigger */}
              <button
                type="button"
                onClick={openWishlist}
                aria-label="Open Wishlist"
                className="relative p-2 sm:p-2.5 text-[#77796D] hover:text-[#292D22] bg-white/80 hover:bg-white border border-[#EAE6D8] hover:border-[#858E69] rounded-xl transition-all"
              >
                <Heart className="w-4 h-4" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#292D22] text-white text-[10px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-semibold shadow-xs">
                    {wishlistCount > 9 ? "9+" : wishlistCount}
                  </span>
                )}
              </button>

              {/* Account Dropdown / Link */}
              {isAuthenticated ? (
                <div className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-white/80 hover:bg-white border border-[#EAE6D8] hover:border-[#606B45] rounded-xl transition-all text-xs text-[#292D22]"
                  >
                    <Avatar name={user.name || "User"} size="xs" />
                    <span className="max-w-[80px] truncate font-medium">
                      {user.name?.split(" ")[0]}
                    </span>
                    {isAdmin && (
                      <Badge variant="dark" size="xs" className="uppercase rounded">
                        Admin
                      </Badge>
                    )}
                  </button>

                  {isUserMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl border border-[#EAE6D8] shadow-lg py-1.5 z-50 animate-fade-in text-xs">
                      <div className="px-3.5 py-2 border-b border-[#EAE6D8]">
                        <p className="font-semibold text-[#292D22] truncate">{user.name}</p>
                        <p className="text-[11px] text-[#77796D] truncate">{user.email}</p>
                      </div>
                      <Link
                        href="/profile"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
                      >
                        <UserIcon className="w-3.5 h-3.5 text-[#606B45]" />
                        My Profile
                      </Link>
                      <Link
                        href="/orders"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
                      >
                        <Package className="w-3.5 h-3.5 text-[#606B45]" />
                        My Orders
                      </Link>
                      <Link
                        href="/reviews"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#606B45]" />
                        My Reviews
                      </Link>
                      {isAdmin && (
                        <>
                          {hasPermission("dashboard.view") && (
                            <Link
                              href="/admin"
                              prefetch={false}
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-2 px-3.5 py-2 text-[#414B30] font-semibold hover:bg-[#F7F5EC] transition-colors"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#606B45]" />
                              Admin Dashboard
                            </Link>
                          )}
                          {hasPermission("orders.view") && (
                            <Link
                              href="/admin/orders"
                              prefetch={false}
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-2 px-3.5 py-2 text-[#414B30] font-semibold hover:bg-[#F7F5EC] transition-colors"
                            >
                              <ShoppingBag className="w-3.5 h-3.5 text-[#606B45]" />
                              Order Manager
                            </Link>
                          )}
                          {hasPermission("products.view") && (
                            <Link
                              href="/admin/products"
                              prefetch={false}
                              onClick={() => setIsUserMenuOpen(false)}
                              className="flex items-center gap-2 px-3.5 py-2 text-[#414B30] font-semibold hover:bg-[#F7F5EC] transition-colors"
                            >
                              <Package className="w-3.5 h-3.5 text-[#606B45]" />
                              Product Manager
                            </Link>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-2 text-red-600 hover:bg-red-50 transition-colors text-left"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/login"
                  aria-label="Account"
                  className="hidden sm:flex p-2.5 text-[#77796D] hover:text-[#292D22] bg-white/80 hover:bg-white border border-[#EAE6D8] hover:border-[#858E69] rounded-xl transition-all"
                >
                  <UserIcon className="w-4 h-4" />
                </Link>
              )}

              {/* Cart / Checkout Drawer Trigger */}
              <button
                type="button"
                onClick={openCheckout}
                aria-label="View Bag and Checkout"
                className="relative flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 bg-[#606B45] hover:bg-[#414B30] text-white rounded-xl transition-all shadow-xs active:scale-[0.98]"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline text-xs font-medium">Bag</span>
                <span className="bg-white/20 text-white text-[11px] min-w-[18px] sm:min-w-[20px] h-[18px] sm:h-5 px-1 sm:px-1.5 rounded-full flex items-center justify-center font-semibold">
                  {cartCount > 9 ? "9+" : cartCount}
                </span>
              </button>

              {/* Mobile side navbar toggle */}
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Open Menu"
                className="lg:hidden p-2 text-[#292D22] bg-white/80 border border-[#EAE6D8] rounded-xl hover:bg-white transition-colors"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>

          {/* Auto Search dropdown */}
          {isSearchOpen && (
            <div className="pb-4 pt-1 animate-fade-in">
              <AutoSearch
                isOpen={isSearchOpen}
                onClose={() => setIsSearchOpen(false)}
              />
            </div>
          )}
        </div>
      </header>

      {/* Full-Height Mobile Side Navbar Drawer (outside <header> so backdrop-blur never clips h-dvh) */}
      <div
        className={`lg:hidden fixed inset-0 z-[9995] h-dvh transition-all duration-300 ${
          isMobileMenuOpen
            ? "pointer-events-auto visible"
            : "pointer-events-none invisible"
        }`}
      >
        {/* Backdrop */}
        <div
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
          className={`absolute inset-0 bg-[#292D22]/60 backdrop-blur-sm transition-opacity duration-300 ${
            isMobileMenuOpen ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Full-Height Side Drawer */}
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className={`absolute top-0 left-0 bottom-0 h-full w-[300px] max-w-[85vw] bg-white shadow-2xl border-r border-[#EAE6D8] flex flex-col justify-between transition-transform duration-300 ease-out transform ${
            isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between px-5 py-4 bg-[#F7F5EC] border-b border-[#EAE6D8] shrink-0">
            <Link
              href="/"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center gap-2"
            >
              <div className="w-8 h-8 bg-[#606B45] rounded-xl flex items-center justify-center text-white shadow-xs">
                <Leaf className="w-4 h-4" />
              </div>
              <span className="font-heading font-semibold text-base text-[#292D22]">
                Mayur<span className="text-[#606B45]"> Poshak</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-label="Close Navigation"
              className="p-1.5 rounded-lg text-[#77796D] hover:text-[#292D22] hover:bg-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#77796D] px-3 block mb-2">
                Navigation
              </span>
              {navLinks.map((link) => {
                const isActive = isLinkActive(link.href);
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsSearchOpen(false);
                      syncHashFromHref(link.href);
                    }}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[#606B45] text-white shadow-xs"
                        : "text-[#292D22] hover:bg-[#F7F5EC]"
                    }`}
                  >
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Quick Actions in Mobile Drawer */}
            <div className="pt-4 border-t border-[#EAE6D8] space-y-1">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#77796D] px-3 block mb-2">
                My Store
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  openWishlist();
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4 text-[#606B45]" />
                  Wishlist
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#F7F5EC] border border-[#EAE6D8] text-[#414B30]">
                  {wishlistCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  openCheckout();
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <ShoppingBag className="w-4 h-4 text-[#606B45]" />
                  Express Bag
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#606B45] text-white">
                  {cartCount}
                </span>
              </button>
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="p-4 border-t border-[#EAE6D8] bg-[#F7F5EC]/70 space-y-3 shrink-0">
            {isAuthenticated ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={user.name || "User"} size="xs" className="w-7 h-7" />
                    <div>
                      <p className="text-xs font-semibold text-[#292D22] truncate max-w-[140px]">
                        {user.name}
                      </p>
                      <p className="text-[10px] text-[#77796D] truncate max-w-[140px]">
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <Badge variant="subtle" size="xs" className="bg-[#EAE6D8]">
                    {user.role}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {isAdmin && (
                    <>
                      <Link
                        href={adminLandingRoute}
                        prefetch={false}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#414B30] bg-[#F7F5EC] border border-[#EAE6D8] py-2.5 rounded-xl transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-[#606B45]" />
                        Admin
                      </Link>
                      {hasPermission("orders.view") && (
                        <Link
                          href="/admin/orders"
                          prefetch={false}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#414B30] bg-[#F7F5EC] border border-[#EAE6D8] py-2.5 rounded-xl transition-colors"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 text-[#606B45]" />
                          Orders
                        </Link>
                      )}
                      {hasPermission("products.view") && (
                        <Link
                          href="/admin/products"
                          prefetch={false}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#414B30] bg-[#F7F5EC] border border-[#EAE6D8] py-2.5 rounded-xl transition-colors"
                        >
                          <Package className="w-3.5 h-3.5 text-[#606B45]" />
                          Products
                        </Link>
                      )}
                    </>
                  )}
                  <Link
                    href="/orders"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium text-[#292D22] bg-white border border-[#EAE6D8] py-2.5 rounded-xl transition-colors"
                  >
                    <Package className="w-3.5 h-3.5 text-[#606B45]" />
                    Orders
                  </Link>
                  <Link
                    href="/reviews"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium text-[#292D22] bg-white border border-[#EAE6D8] py-2.5 rounded-xl transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#606B45]" />
                    Reviews
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium text-[#292D22] bg-white border border-[#EAE6D8] py-2.5 rounded-xl transition-colors"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#606B45]" />
                    Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      logout();
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 py-2.5 rounded-xl transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium text-[#292D22] bg-white border border-[#EAE6D8] hover:border-[#606B45] py-3 rounded-xl transition-colors"
                >
                  <UserIcon className="w-3.5 h-3.5 text-[#606B45]" />
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex-1 flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-[#606B45] hover:bg-[#414B30] py-3 rounded-xl transition-colors shadow-xs"
                >
                  Create Account
                </Link>
              </div>
            )}
            <p className="text-[11px] text-center text-[#77796D]">
              Free shipping on orders over $150
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
