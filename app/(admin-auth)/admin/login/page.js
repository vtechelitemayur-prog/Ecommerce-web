import { redirect } from "next/navigation";

// The admin and customer sign-in flows are unified into a single role-based
// page. This route is kept as a permanent entry point so existing links and
// bookmarks (e.g. /admin/login?redirect=/admin/orders) keep working.
export default async function AdminLoginPage({ searchParams }) {
  const params = await searchParams;
  const redirectTo =
    typeof params?.redirect === "string" ? params.redirect : "";

  redirect(
    redirectTo
      ? `/login?redirect=${encodeURIComponent(redirectTo)}`
      : "/login",
  );
}
