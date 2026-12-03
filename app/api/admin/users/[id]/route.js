import {
  resetStaffTemporaryPassword,
  updateStaffUser,
} from "@/controllers/admin/rbac.controller";

export const PATCH = updateStaffUser;
export const POST = resetStaffTemporaryPassword;
