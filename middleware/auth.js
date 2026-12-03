import { verifyAccessToken } from "@/lib/jwt";
import connectDB from "@/lib/db";
import User from "@/models/User";
import { buildUserAccess } from "@/services/rbac/roles.service";
import { userHasAdminPermission } from "@/lib/admin-permissions";

export function extractAccessToken(request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7).trim();
  }

  if (request.cookies && typeof request.cookies.get === "function") {
    const cookieToken = request.cookies.get("accessToken");
    if (cookieToken) {
      return cookieToken.value;
    }
  }

  return null;
}

export async function authenticateRequest(request) {
  const token = extractAccessToken(request);

  if (!token) {
    return {
      authenticated: false,
      status: 401,
      error: "Authentication token missing. Please sign in.",
    };
  }

  const decoded = verifyAccessToken(token);

  if (!decoded || !decoded.userId) {
    return {
      authenticated: false,
      status: 401,
      error:
        "Invalid or expired access token. Please sign in or refresh your session.",
    };
  }

  await connectDB();
  const dbUser = await User.findById(decoded.userId)
    .select("-password")
    .lean();
  if (!dbUser) {
    return {
      authenticated: false,
      status: 401,
      error: "User account no longer exists.",
    };
  }

  if (dbUser.isActive === false) {
    return {
      authenticated: false,
      status: 401,
      error: "User account is inactive.",
    };
  }

  return {
    authenticated: true,
    user: await buildUserAccess(dbUser),
  };
}

export function hasRole(user, ...allowedRoles) {
  if (!user || !user.role) return false;
  return allowedRoles.includes(user.role);
}

export function hasPermission(user, permission) {
  return userHasAdminPermission(user, permission);
}
