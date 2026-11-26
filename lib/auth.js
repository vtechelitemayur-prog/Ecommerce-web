import { NextResponse } from "next/server";
import { verifyAccessToken } from "./jwt.js";
import connectDB from "./db.js";
import User from "../models/User.js";

/**
 * Extracts the Bearer access token from the Authorization header
 * or fallback cookies.
 */
export function extractAccessToken(request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.substring(7).trim();
  }

  // Fallback to cookie if present
  if (request.cookies && typeof request.cookies.get === "function") {
    const cookieToken = request.cookies.get("accessToken");
    if (cookieToken) {
      return cookieToken.value;
    }
  }

  return null;
}

/**
 * Authenticates the incoming request for Next.js Route Handlers.
 * Returns { user } on success, or { error, status } on failure.
 */
export async function authenticateRequest(
  request,
  options = { checkDatabase: true },
) {
  const token = extractAccessToken(request);
  console.log(token);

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

/**
 * Enforces role-based permissions (RBAC).
 * Returns true if the user possesses one of the allowed roles.
 */
export function hasRole(user, ...allowedRoles) {
  if (!user || !user.role) return false;
  return allowedRoles.includes(user.role);
}

/**
 * Standard cookie configuration for HttpOnly Refresh Token
 */
export const REFRESH_COOKIE_NAME = "refreshToken";

export function getRefreshCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    name: REFRESH_COOKIE_NAME,
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
  };
}

/**
 * Standard JSON error response helper
 */
export function jsonError(message, status = 400, extra = {}) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      ...extra,
    },
    { status },
  );
}

/**
 * Standard JSON success response helper
 */
export function jsonSuccess(data, status = 200) {
  return NextResponse.json(
    {
      success: true,
      ...data,
    },
    { status },
  );
}
