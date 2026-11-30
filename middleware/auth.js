import { verifyAccessToken } from "@/lib/jwt";
import connectDB from "@/lib/db";
import User from "@/models/User";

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

export async function authenticateRequest(
  request,
  options = { checkDatabase: true },
) {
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

  if (options.checkDatabase) {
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

    return {
      authenticated: true,
      user: {
        id: dbUser._id.toString(),
        name: dbUser.name,
        email: dbUser.email,
        role: dbUser.role,
        createdAt: dbUser.createdAt,
      },
    };
  }

  return {
    authenticated: true,
    user: {
      id: decoded.userId,
      role: decoded.role || "customer",
      email: decoded.email,
      name: decoded.name,
    },
  };
}

export function hasRole(user, ...allowedRoles) {
  if (!user || !user.role) return false;
  return allowedRoles.includes(user.role);
}
