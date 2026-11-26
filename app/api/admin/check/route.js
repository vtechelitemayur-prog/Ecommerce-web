import { authenticateRequest, hasRole, jsonError, jsonSuccess } from "@/lib/auth";

/**
 * GET /api/admin/check
 * Protected Route: Requires authenticated user with 'admin' role.
 * Demonstrates and verifies role-based authorization (RBAC).
 */
export async function GET(request) {
  try {
    const authResult = await authenticateRequest(request, { checkDatabase: true });

    if (!authResult.authenticated) {
      return jsonError(authResult.error, authResult.status);
    }

    const { user } = authResult;

    // RBAC check: verify admin role
    if (!hasRole(user, "admin")) {
      return jsonError(
        "Forbidden: You do not have permission to access admin resources.",
        403,
        { requiredRole: "admin", currentRole: user.role }
      );
    }

    return jsonSuccess({
      message: "Admin authorization verified successfully.",
      authorized: true,
      admin: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error?.digest === "NEXT_PRERENDER_INTERRUPTED") throw error;
    console.error("[Admin Check API Error]:", error);
    return jsonError("Internal server error during authorization check", 500);
  }
}
