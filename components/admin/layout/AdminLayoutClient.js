"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import AdminSidebar from "./AdminSidebar";
import AdminHeader from "./AdminHeader";
import { getAdminRoutePermission } from "@/lib/admin-permissions";
import { Button } from "@/components/ui";
import { ErrorState, LoadingState } from "@/components/feedback";

export default function AdminLayoutClient({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isAdmin,
    isLoading: authLoading,
    isLoggingOut,
    hasPermission,
    refreshCurrentUser,
  } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [revalidationVersion, setRevalidationVersion] = useState(0);
  const [permissionValidation, setPermissionValidation] = useState({
    key: null,
    error: null,
  });
  const permissionRefreshRef = useRef(null);
  const permissionValidationKey = `${pathname}:${revalidationVersion}`;

  // Close mobile sidebar whenever route changes
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    let scheduledFrame = null;
    const revalidate = () => {
      if (document.visibilityState !== "visible" || scheduledFrame !== null) {
        return;
      }
      scheduledFrame = window.requestAnimationFrame(() => {
        scheduledFrame = null;
        setRevalidationVersion((version) => version + 1);
      });
    };

    window.addEventListener("popstate", revalidate);
    window.addEventListener("pageshow", revalidate);
    window.addEventListener("focus", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    const intervalId = window.setInterval(revalidate, 30_000);

    return () => {
      if (scheduledFrame !== null) {
        window.cancelAnimationFrame(scheduledFrame);
      }
      window.removeEventListener("popstate", revalidate);
      window.removeEventListener("pageshow", revalidate);
      window.removeEventListener("focus", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin || user?.mustChangePassword) {
      return;
    }

    let active = true;
    const request = permissionRefreshRef.current || refreshCurrentUser();
    if (!permissionRefreshRef.current) {
      permissionRefreshRef.current = request;
      request.then(
        () => {
          if (permissionRefreshRef.current === request) {
            permissionRefreshRef.current = null;
          }
        },
        () => {
          if (permissionRefreshRef.current === request) {
            permissionRefreshRef.current = null;
          }
        },
      );
    }

    request
      .then(() => {
        if (active) setPermissionValidation({ key: permissionValidationKey, error: null });
      })
      .catch((error) => {
        if (!active) return;
        console.error("Could not refresh admin permissions:", error);
        setPermissionValidation({
          key: permissionValidationKey,
          error: error.message || "Could not verify admin permissions",
        });
      });

    return () => {
      active = false;
    };
  }, [
    authLoading,
    isAuthenticated,
    isAdmin,
    permissionValidationKey,
    refreshCurrentUser,
    user?.mustChangePassword,
  ]);

  useEffect(() => {
    if (authLoading || isLoggingOut) return;
    if (!isAuthenticated) {
      router.replace(`/admin/login?redirect=${encodeURIComponent(pathname)}`);
    } else if (!isAdmin) {
      router.replace("/");
    } else if (
      user?.mustChangePassword &&
      pathname !== "/admin/change-password"
    ) {
      router.replace("/admin/change-password");
    } else if (
      !user?.mustChangePassword &&
      pathname === "/admin/change-password"
    ) {
      router.replace("/admin");
    }
  }, [
    authLoading,
    isAuthenticated,
    isAdmin,
    isLoggingOut,
    pathname,
    router,
    user?.mustChangePassword,
  ]);

  // Handle Authentication Loading State
  if (authLoading || isLoggingOut || !isAuthenticated || !isAdmin) {
    return (
      <LoadingState
        fullScreen
        message={
          authLoading
            ? "Verifying Admin Session..."
            : isLoggingOut
              ? "Signing Out..."
              : "Redirecting..."
        }
      />
    );
  }

  if (user?.mustChangePassword) {
    return pathname === "/admin/change-password" ? (
      children
    ) : (
      <div className="min-h-screen bg-[#F7F5EC]" />
    );
  }

  if (pathname === "/admin/change-password") {
    return <div className="min-h-screen bg-[#F7F5EC]" />;
  }

  const requiredPermission = getAdminRoutePermission(pathname);

  if (
    permissionValidation.key === permissionValidationKey &&
    permissionValidation.error
  ) {
    return (
      <main className="min-h-screen bg-[#F7F5EC] p-6">
        <ErrorState
          title="Access could not be verified"
          description={permissionValidation.error}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => setRevalidationVersion((version) => version + 1)}
            >
              Try again
            </Button>
          }
        />
      </main>
    );
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <main className="min-h-screen bg-[#F7F5EC] p-6">
        <ErrorState
          variant="warning"
          title="Access restricted"
          description="Your assigned role does not allow access to this section."
        />
      </main>
    );
  }

  // Authenticated Admin Shell
  return (
    <div className="min-h-screen bg-[#F7F5EC] flex">
      {/* Sidebar */}
      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <AdminHeader onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
