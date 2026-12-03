export const instant = false;

import { Suspense } from "react";
import { redirect } from "next/navigation";
import AdminLayoutClient from "@/components/admin/layout/AdminLayoutClient";
import { USER_ROLES } from "@/constants/auth";
import { getRequestSession } from "@/lib/server-auth";

export const metadata = {
  title: "Admin Portal | Mayur Poshak",
  description: "Administrative dashboard for managing products, catalog, inventory, and customer orders.",
};

async function AdminAuthorizationBoundary({ children }) {
  const session = await getRequestSession();

  if (session.user && session.user.role !== USER_ROLES.ADMIN) {
    redirect("/");
  }

  if (!session.user && session.hasRefreshToken) {
    redirect("/admin/login");
  }

  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}

export default function AdminLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F5EC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#606B45] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <AdminAuthorizationBoundary>{children}</AdminAuthorizationBoundary>
    </Suspense>
  );
}
