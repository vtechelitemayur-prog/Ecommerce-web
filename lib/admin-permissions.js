export function userHasAdminPermission(user, permission) {
  if (!user || user.role !== "admin" || user.mustChangePassword === true) {
    return false;
  }

  return (
    user.isSuperAdmin === true ||
    (Array.isArray(user.permissions) && user.permissions.includes(permission))
  );
}

export function getAdminRoutePermission(pathname) {
  if (pathname === "/admin") return "dashboard.view";
  if (pathname.startsWith("/admin/orders")) return "orders.view";
  if (pathname.startsWith("/admin/products/add")) return "products.create";
  if (pathname.startsWith("/admin/products/edit")) return "products.edit";
  if (pathname.startsWith("/admin/products")) return "products.view";
  if (pathname.startsWith("/admin/categories")) return "categories.view";
  if (pathname.startsWith("/admin/customers")) return "customers.view";
  if (pathname.startsWith("/admin/users")) return "users.view";
  if (pathname.startsWith("/admin/roles")) return "roles.view";
  if (pathname.startsWith("/admin/permissions")) return "roles.edit";
  if (pathname.startsWith("/admin/coupons")) return "coupons.view";
  if (pathname.startsWith("/admin/reviews")) return "reviews.view";
  return null;
}

const ADMIN_LANDING_ROUTES = [
  ["dashboard.view", "/admin"],
  ["products.view", "/admin/products"],
  ["categories.view", "/admin/categories"],
  ["orders.view", "/admin/orders"],
  ["products.create", "/admin/products/add"],
  ["customers.view", "/admin/customers"],
  ["users.view", "/admin/users"],
  ["roles.view", "/admin/roles"],
  ["roles.edit", "/admin/permissions"],
  ["coupons.view", "/admin/coupons"],
  ["reviews.view", "/admin/reviews"],
];

export function getAdminLandingRoute(user) {
  return (
    ADMIN_LANDING_ROUTES.find(([permission]) =>
      userHasAdminPermission(user, permission),
    )?.[1] || null
  );
}
