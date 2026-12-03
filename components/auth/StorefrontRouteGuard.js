"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { LoadingState } from "@/components/feedback";

export default function StorefrontRouteGuard({
  children,
  hasServerSession,
}) {
  const router = useRouter();
  const { isAdmin, isLoading, user } = useAuth();

  useEffect(() => {
    if (!isLoading && isAdmin) {
      router.replace(getAdminLandingRoute(user) || "/admin");
    }
  }, [isAdmin, isLoading, router, user]);

  if (isAdmin || (!hasServerSession && isLoading)) {
    return <LoadingState fullScreen message="" />;
  }

  return children;
}
