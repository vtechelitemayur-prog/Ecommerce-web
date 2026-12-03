import AdminChangePasswordClient from "./AdminChangePasswordClient";
import { redirect } from "next/navigation";
import { getRequestSession } from "@/lib/server-auth";
import { getAdminLandingRoute } from "@/lib/admin-permissions";

export const instant = false;

export default async function AdminChangePasswordPage() {
  const { user } = await getRequestSession();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/");
  if (!user.mustChangePassword) {
    redirect(getAdminLandingRoute(user) || "/admin");
  }

  return <AdminChangePasswordClient />;
}
