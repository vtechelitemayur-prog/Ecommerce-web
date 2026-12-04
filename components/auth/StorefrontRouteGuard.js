"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { LoadingState } from "@/components/feedback";

export default function StorefrontRouteGuard({ children }) {
  const router = useRouter();
  const { isAdmin, user } = useAuth();

  useEffect(() => {
    if (isAdmin) {
      router.replace(getAdminLandingRoute(user) || "/admin");
    }
  }, [isAdmin, router, user]);

  if (isAdmin) {
    return <LoadingState fullScreen message="" />;
  }

  return children;
}
