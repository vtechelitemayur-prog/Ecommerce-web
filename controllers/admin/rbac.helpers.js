import { authenticateRequest, hasPermission } from "@/middleware/auth";
import { jsonError } from "@/lib/api-response";

export async function authorizeAdminRequest(
  request,
  permissions,
  { requireAll = false } = {},
) {
  const authResult = await authenticateRequest(request);
  if (!authResult.authenticated) {
    return {
      user: null,
      response: jsonError(authResult.error, authResult.status),
    };
  }

  if (authResult.user.role !== "admin") {
    return {
      user: null,
      response: jsonError("Administrator access required", 403),
    };
  }

  const allowedPermissions = Array.isArray(permissions)
    ? permissions
    : [permissions];
  const checkPermission = requireAll ? "every" : "some";
  if (!allowedPermissions[checkPermission]((permission) =>
    hasPermission(authResult.user, permission),
  )) {
    return {
      user: null,
      response: jsonError("You do not have permission to perform this action", 403),
    };
  }

  return { user: authResult.user, response: null };
}
