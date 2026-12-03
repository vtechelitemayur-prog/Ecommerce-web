import {
  createRole,
  listRoles,
} from "@/controllers/admin/rbac.controller";

export const GET = listRoles;
export const POST = createRole;
