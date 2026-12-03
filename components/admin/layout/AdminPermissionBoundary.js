import { redirect } from "next/navigation";
import { getRequestSession } from "@/lib/server-auth";
import {
  getAdminLandingRoute,
  userHasAdminPermission,
} from "@/lib/admin-permissions";
import { ErrorState } from "@/components/feedback";

function AccessRestricted() {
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

export default async function AdminPermissionBoundary({
  permission,
  children,
  fallbackToLanding = false,
}) {
  const { user } = await getRequestSession();

  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/");
  if (user.mustChangePassword) redirect("/admin/change-password");

  if (!userHasAdminPermission(user, permission)) {
    if (fallbackToLanding) {
      const landingRoute = getAdminLandingRoute(user);
      if (landingRoute && landingRoute !== "/admin") redirect(landingRoute);
    }

    return <AccessRestricted />;
  }

  return children;
}
