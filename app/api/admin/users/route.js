import {
  createStaffUser,
  listStaffUsers,
} from "@/controllers/admin/rbac.controller";

export const GET = listStaffUsers;
export const POST = createStaffUser;
