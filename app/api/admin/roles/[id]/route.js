import {
  deleteRole,
  updateRole,
} from "@/controllers/admin/rbac.controller";

export const PATCH = updateRole;
export const DELETE = deleteRole;
