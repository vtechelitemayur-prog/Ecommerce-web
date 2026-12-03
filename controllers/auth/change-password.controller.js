import { authenticateRequest } from "@/middleware/auth";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { findUserById } from "@/services/users/users.service";

export async function changeTemporaryPassword(request) {
  try {
    const authResult = await authenticateRequest(request);
    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    if (
      authResult.user.role !== "admin" ||
      authResult.user.mustChangePassword !== true
    ) {
      return jsonError("A temporary staff password is not pending", 409);
    }

    const body = await request.json().catch(() => null);
    if (
      !body ||
      typeof body.currentPassword !== "string" ||
      typeof body.newPassword !== "string"
    ) {
      return jsonError("Current and new passwords are required", 400);
    }
    if (body.newPassword.length < 12 || body.newPassword.length > 128) {
      return jsonError("New password must be between 12 and 128 characters", 400);
    }
    if (body.currentPassword === body.newPassword) {
      return jsonError("Choose a password different from the temporary password", 400);
    }

    const user = await findUserById(authResult.user.id, {
      lean: false,
      includePassword: true,
    });
    if (!user || !(await user.comparePassword(body.currentPassword))) {
      return jsonError("Current password is incorrect", 401);
    }
    if (user.mustChangePassword !== true || user.isActive === false) {
      return jsonError("This password change is no longer available", 409);
    }

    user.password = body.newPassword;
    user.mustChangePassword = false;
    await user.save();

    return jsonSuccess({ message: "Password updated successfully" });
  } catch (error) {
    console.error("[Change Temporary Password Error]:", error);
    return jsonError("Failed to update password", 500);
  }
}
