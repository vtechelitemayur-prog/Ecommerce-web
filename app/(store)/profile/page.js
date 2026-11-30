"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  ShieldCheck,
  Calendar,
  ShoppingBag,
  Heart,
  Package,
  LogOut,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout, isAdmin } = useAuth();
  const { cartCount, wishlistCount, openCheckout, openWishlist } = useCart();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-[#F7F5EC]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[#77796D]">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const joinDate = user.createdAt
    ? new Date(user.createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Member";

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Profile Card */}
        <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-[#EAE6D8]">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#606B45] text-white flex items-center justify-center font-heading text-2xl font-bold shadow-xs">
                {user.name?.charAt(0)?.toUpperCase() || "M"}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-semibold text-[#292D22] font-heading">
                    {user.name}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide uppercase ${
                      isAdmin
                        ? "bg-[#414B30] text-white"
                        : "bg-[#F7F5EC] border border-[#EAE6D8] text-[#606B45]"
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {user.role}
                  </span>
                </div>
                <p className="text-xs text-[#77796D] flex items-center gap-1.5 mt-1">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#EAE6D8] hover:border-red-300 text-xs font-medium text-[#77796D] hover:text-red-700 hover:bg-red-50/50 transition-colors self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>

          {/* Account Overview Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
            <div className="p-4 rounded-2xl bg-[#F7F5EC]/60 border border-[#EAE6D8]/80">
              <span className="text-[11px] font-medium text-[#77796D] block mb-1">
                Account Status
              </span>
              <span className="text-sm font-semibold text-[#292D22] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Active Verified
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F5EC]/60 border border-[#EAE6D8]/80">
              <span className="text-[11px] font-medium text-[#77796D] block mb-1">
                Member Since
              </span>
              <span className="text-sm font-semibold text-[#292D22] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#606B45]" />
                {joinDate}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F5EC]/60 border border-[#EAE6D8]/80">
              <span className="text-[11px] font-medium text-[#77796D] block mb-1">
                Membership Tier
              </span>
              <span className="text-sm font-semibold text-[#606B45] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {isAdmin ? "Administrator" : "Olive Privileged"}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Shopping Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center text-[#606B45]">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#292D22]">
                  My Orders
                </h3>
                <p className="text-xs text-[#77796D]">
                  Track and view order history
                </p>
              </div>
            </div>
            <Link
              href="/orders"
              className="mp-btn-primary px-4 py-2 text-xs flex items-center justify-center gap-1.5 w-full text-center"
            >
              View Orders <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center text-[#606B45]">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#292D22]">
                  Shopping Bag
                </h3>
                <p className="text-xs text-[#77796D]">
                  {cartCount} item{cartCount === 1 ? "" : "s"} in your current bag
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCheckout}
              className="mp-btn-outline px-4 py-2 text-xs flex items-center justify-center gap-1.5 w-full"
            >
              Open Bag <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center text-[#606B45]">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#292D22]">
                  Saved Wishlist
                </h3>
                <p className="text-xs text-[#77796D]">
                  {wishlistCount} item{wishlistCount === 1 ? "" : "s"} saved for later
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openWishlist}
              className="mp-btn-outline px-4 py-2 text-xs flex items-center justify-center gap-1.5 w-full"
            >
              View Wishlist <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Explore Collection Banner */}
        <div className="bg-[#414B30] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-semibold font-heading">
              Ready to elevate your everyday wardrobe?
            </h3>
            <p className="text-xs text-[#F7F5EC]/80 mt-1">
              Explore our new seasonal arrivals crafted with sustainable fabrics.
            </p>
          </div>
          <Link
            href="/products"
            className="px-5 py-3 rounded-xl bg-white text-[#292D22] hover:bg-[#F7F5EC] text-xs font-semibold whitespace-nowrap transition-colors"
          >
            Shop Collection
          </Link>
        </div>
      </div>
    </div>
  );
}
