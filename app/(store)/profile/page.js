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
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { LoadingState } from "@/components/feedback";
import { Container } from "@/components/layout";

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
    return <LoadingState message="Loading profile..." className="min-h-[70vh] bg-[#F7F5EC]" />;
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
    <div className="min-h-[85vh] bg-[#F7F5EC] py-8 sm:py-10">
      <Container size="md" className="space-y-6">
        {/* Profile Card */}
        <Card radius="xl" padding="lg" className="shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-[#EAE6D8]">
            <div className="flex items-center gap-4">
              <Avatar name={user.name || "Member"} size="xl" />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-semibold text-[#292D22] font-heading">
                    {user.name}
                  </h1>
                  <Badge
                    variant={isAdmin ? "dark" : "subtle"}
                    size="sm"
                    className="uppercase tracking-wide"
                    icon={<ShieldCheck className="w-3 h-3" />}
                  >
                    {user.role}
                  </Badge>
                </div>
                <p className="text-xs text-[#77796D] flex items-center gap-1.5 mt-1">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </p>
              </div>
            </div>

            <Button
              variant="danger-outline"
              size="sm"
              onClick={logout}
              leftIcon={<LogOut className="w-3.5 h-3.5" />}
              className="self-start sm:self-auto"
            >
              Sign Out
            </Button>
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

            <Card variant="subtle" padding="sm" className="rounded-2xl">
              <span className="text-[11px] font-medium text-[#77796D] block mb-1">
                Membership Tier
              </span>
              <span className="text-sm font-semibold text-[#606B45] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {isAdmin ? "Administrator" : "Olive Privileged"}
              </span>
            </Card>
          </div>
        </Card>

        {/* Quick Shopping Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card radius="xl" padding="md" className="shadow-sm flex flex-col justify-between gap-4">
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
            <Button
              href="/orders"
              size="sm"
              fullWidth
              rightIcon={<ArrowRight className="w-3 h-3" />}
            >
              View Orders
            </Button>
          </Card>

          <Card radius="xl" padding="md" className="shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] flex items-center justify-center text-[#606B45]">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#292D22]">
                  My Reviews
                </h3>
                <p className="text-xs text-[#77796D]">
                  Manage submitted product reviews
                </p>
              </div>
            </div>
            <Button
              href="/reviews"
              variant="outline"
              size="sm"
              fullWidth
              rightIcon={<ArrowRight className="w-3 h-3" />}
            >
              View Reviews
            </Button>
          </Card>

          <Card radius="xl" padding="md" className="shadow-sm flex flex-col justify-between gap-4">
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
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={openCheckout}
              rightIcon={<ArrowRight className="w-3 h-3" />}
            >
              Open Bag
            </Button>
          </Card>

          <Card radius="xl" padding="md" className="shadow-sm flex flex-col justify-between gap-4">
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
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={openWishlist}
              rightIcon={<ArrowRight className="w-3 h-3" />}
            >
              View Wishlist
            </Button>
          </Card>
        </div>

        {/* Explore Collection Banner */}
        <Card variant="dark" radius="xl" padding="lg" className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-semibold font-heading">
              Ready to elevate your everyday wardrobe?
            </h3>
            <p className="text-xs text-[#F7F5EC]/80 mt-1">
              Explore our new seasonal arrivals crafted with sustainable fabrics.
            </p>
          </div>
          <Button href="/products" variant="white" size="md">
            Shop Collection
          </Button>
        </Card>
      </Container>
    </div>
  );
}
