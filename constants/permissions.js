export const PERMISSION_GROUPS = Object.freeze([
  {
    key: "products",
    label: "Product Management",
    permissions: [
      { key: "products.view", label: "View products" },
      { key: "products.create", label: "Create products" },
      { key: "products.edit", label: "Edit products" },
      { key: "products.delete", label: "Delete products" },
    ],
  },
  {
    key: "categories",
    label: "Category Management",
    permissions: [
      { key: "categories.view", label: "View categories" },
      { key: "categories.create", label: "Create categories" },
      { key: "categories.edit", label: "Edit categories" },
      { key: "categories.delete", label: "Delete categories" },
    ],
  },
  {
    key: "orders",
    label: "Order Management",
    permissions: [
      { key: "orders.view", label: "View orders" },
      { key: "orders.update", label: "Update orders" },
      { key: "orders.cancel", label: "Cancel orders" },
      { key: "orders.refund", label: "Refund orders" },
    ],
  },
  {
    key: "customers",
    label: "Customer Management",
    permissions: [
      { key: "customers.view", label: "View customers" },
      {
        key: "customers.edit",
        label: "Edit customer names",
      },
    ],
  },
  {
    key: "users",
    label: "User Management",
    permissions: [
      { key: "users.view", label: "View staff users" },
      { key: "users.create", label: "Create staff users" },
      { key: "users.edit", label: "Edit staff users" },
      { key: "users.deactivate", label: "Activate or deactivate staff users" },
    ],
  },
  {
    key: "roles",
    label: "Role Management",
    permissions: [
      { key: "roles.view", label: "View roles" },
      { key: "roles.create", label: "Create roles" },
      { key: "roles.edit", label: "Edit roles and permissions" },
      { key: "roles.delete", label: "Delete roles" },
      { key: "roles.assign", label: "Assign roles to staff" },
    ],
  },
  {
    key: "dashboard",
    label: "Dashboard",
    permissions: [{ key: "dashboard.view", label: "View dashboard" }],
  },
  {
    key: "coupons",
    label: "Coupon Management",
    permissions: [
      { key: "coupons.view", label: "View coupons and redemptions" },
      { key: "coupons.create", label: "Create coupons" },
      { key: "coupons.edit", label: "Edit coupons" },
      { key: "coupons.delete", label: "Delete or archive coupons" },
    ],
  },
  {
    key: "reviews",
    label: "Review Management",
    permissions: [
      { key: "reviews.view", label: "View reviews and analytics" },
      { key: "reviews.reply", label: "Reply to customer reviews" },
      { key: "reviews.delete", label: "Delete reviews" },
    ],
  },
]);

export const ALL_PERMISSIONS = Object.freeze(
  PERMISSION_GROUPS.flatMap((group) =>
    group.permissions.map((permission) => permission.key),
  ),
);

export const PERMISSION_SET = new Set(ALL_PERMISSIONS);

export const BUILT_IN_ROLES = Object.freeze([
  {
    systemKey: "super_admin",
    name: "Super Admin",
    description: "Full access to every administrative capability.",
    permissions: ALL_PERMISSIONS,
  },
  {
    systemKey: "product_manager",
    name: "Product Manager",
    description: "Manages product catalog, category content, and inventory.",
    permissions: [
      "products.view",
      "products.create",
      "products.edit",
      "categories.view",
      "categories.create",
      "categories.edit",
    ],
  },
  {
    systemKey: "order_manager",
    name: "Order Manager",
    description: "Reviews, updates, and cancels customer orders.",
    permissions: ["orders.view", "orders.update", "orders.cancel"],
  },
  {
    systemKey: "support_staff",
    name: "Support Staff",
    description: "Reviews orders and customer records to resolve support requests.",
    permissions: ["orders.view", "customers.view"],
  },
  {
    systemKey: "coupon_manager",
    name: "Coupon Manager",
    description: "Creates and manages discount coupons and views redemption analytics.",
    permissions: ["coupons.view", "coupons.create", "coupons.edit", "coupons.delete"],
  },
]);
