import assert from "node:assert/strict";
import test from "node:test";
import { BUILT_IN_ROLES } from "../constants/permissions.js";
import {
  getAdminLandingRoute,
  getAdminRoutePermission,
  userHasAdminPermission,
} from "../lib/admin-permissions.js";

test("Product Managers land on the catalog without dashboard access", () => {
  const productManagerRole = BUILT_IN_ROLES.find(
    (role) => role.systemKey === "product_manager",
  );
  const user = {
    role: "admin",
    isSuperAdmin: false,
    permissions: productManagerRole.permissions,
  };

  assert.equal(getAdminLandingRoute(user), "/admin/products");
  assert.equal(userHasAdminPermission(user, "products.view"), true);
  assert.equal(userHasAdminPermission(user, "dashboard.view"), false);
  assert.equal(userHasAdminPermission(user, "products.delete"), false);
});

test("admin route permissions map to their specific capabilities", () => {
  assert.equal(getAdminRoutePermission("/admin"), "dashboard.view");
  assert.equal(getAdminRoutePermission("/admin/products"), "products.view");
  assert.equal(
    getAdminRoutePermission("/admin/products/add"),
    "products.create",
  );
  assert.equal(
    getAdminRoutePermission("/admin/products/edit/item-1"),
    "products.edit",
  );
  assert.equal(getAdminRoutePermission("/admin/orders/123"), "orders.view");
  assert.equal(getAdminRoutePermission("/admin/unmapped"), null);
});

test("permissions require an active staff context and no forced password change", () => {
  assert.equal(
    userHasAdminPermission(
      { role: "customer", isSuperAdmin: true, permissions: ["products.view"] },
      "products.view",
    ),
    false,
  );
  assert.equal(
    userHasAdminPermission(
      {
        role: "admin",
        mustChangePassword: true,
        isSuperAdmin: true,
      },
      "products.view",
    ),
    false,
  );
});

test("customer profile editing requires its permission unless the user is Super Admin", () => {
  const supportStaff = BUILT_IN_ROLES.find(
    (role) => role.systemKey === "support_staff",
  );
  const superAdmin = BUILT_IN_ROLES.find(
    (role) => role.systemKey === "super_admin",
  );

  assert.equal(
    userHasAdminPermission(
      { role: "admin", isSuperAdmin: false, permissions: supportStaff.permissions },
      "customers.edit",
    ),
    false,
  );
  assert.equal(
    userHasAdminPermission(
      { role: "admin", isSuperAdmin: false, permissions: ["customers.edit"] },
      "customers.edit",
    ),
    true,
  );
  assert.equal(
    userHasAdminPermission(
      { role: "admin", isSuperAdmin: true, permissions: superAdmin.permissions },
      "customers.edit",
    ),
    true,
  );
});
