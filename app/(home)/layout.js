import { Suspense } from "react";
import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import CheckoutDrawer from "@/components/checkout/CheckoutDrawer";
import WishlistModal from "@/components/cart/WishlistModal";
import StorefrontRouteGuard from "@/components/auth/StorefrontRouteGuard";
import { USER_ROLES } from "@/constants/auth";
import { getRequestSession } from "@/lib/server-auth";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { LoadingState } from "@/components/feedback";

async function HomeSessionBoundary({ children }) {
  const session = await getRequestSession();

  if (session.user?.role === USER_ROLES.ADMIN) {
    redirect(getAdminLandingRoute(session.user) || "/admin");
  }

  return <StorefrontRouteGuard>{children}</StorefrontRouteGuard>;
}

export default function HomeLayout({ children }) {
  return (
    <>
      <Header />
      <main className="pt-[96px] min-h-screen">
        <Suspense
          fallback={<LoadingState message="" className="min-h-[60vh]" />}
        >
          <HomeSessionBoundary>{children}</HomeSessionBoundary>
        </Suspense>
      </main>
      <Footer />
      <CheckoutDrawer />
      <WishlistModal />
    </>
  );
}
