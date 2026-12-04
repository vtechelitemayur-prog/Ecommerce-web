import { NextResponse } from "next/server";
import { findUserByEmail } from "@/services/users/users.service";
import { createRefreshSession } from "@/services/auth/refresh-sessions.service";
import { issueAuthTokens } from "@/services/auth/auth.service";
import { hashToken } from "@/lib/jwt";
import {
  jsonError,
  getRefreshCookieOptions,
  clearLegacyRefreshCookie,
} from "@/lib/api-response";
import { REFRESH_COOKIE_NAME, USER_ROLES } from "@/constants/auth";
import { validateLoginInput } from "@/validators/auth";
import { buildUserAccess } from "@/services/rbac/roles.service";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);

    const validationError = validateLoginInput(body);
    if (validationError) return jsonError(validationError, 400);
    const { email, password, portal = "customer" } = body;

    const normalizedEmail = email.trim().toLowerCase();

    // Query user including password field for verification
    const user = await findUserByEmail(normalizedEmail, { includePassword: true });

    if (!user) {
      return jsonError("Invalid email or password", 401);
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return jsonError("Invalid email or password", 401);
    }

    if (user.isActive === false) {
      return jsonError("This account is inactive. Contact an administrator.", 403);
    }

    // Role-based Portal Policy Checks:
    // User role is strictly fetched from the database, never trusted from client
    const userRole = user.role || USER_ROLES.CUSTOMER;

    // 1. Admin Portal Login Check: /admin/login
    if (portal === "admin") {
      if (userRole !== USER_ROLES.ADMIN) {
        return jsonError(
          "Access denied. Only administrator accounts can sign in to the Admin Portal.",
          403,
          { isCustomerAccount: true }
        );
      }
    }

    // 2. Customer Portal Login Check: /login
    if (portal === "customer") {
      if (userRole === USER_ROLES.ADMIN) {
        return jsonError(
          "Administrator accounts must sign in via the Admin Portal at /admin/login.",
          403,
          { isAdminAccount: true }
        );
      }
    }

    // Generate JWT Access & Refresh tokens
    const safeUser = await buildUserAccess(user);
    const { accessToken, refreshToken } = issueAuthTokens(safeUser);

    // Store refresh session in MongoDB with hashed token
    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    await createRefreshSession({
      user: user._id,
      tokenHash,
      expiresAt,
      ipAddress: ip,
      userAgent,
    });

    // Prepare response with HttpOnly cookie
    const response = NextResponse.json({
      success: true,
      message: "Signed in successfully",
      accessToken,
      user: safeUser,
    });

    // Set HttpOnly, Secure, SameSite refresh token cookie
    const cookieOptions = getRefreshCookieOptions();
    response.cookies.set(REFRESH_COOKIE_NAME, refreshToken, cookieOptions);
    clearLegacyRefreshCookie(response);

    return response;
  } catch (error) {
    console.error("[Login API Error]:", error.message);

    // Distinguish database connectivity problems from other errors so the client
    // receives a meaningful message instead of a misleading authentication error.
    const isDbError =
      error.message?.includes("MongoDB") ||
      error.message?.includes("ECONNREFUSED") ||
      error.message?.includes("querySrv") ||
      error.message?.includes("ENOTFOUND") ||
      error.name === "MongoNetworkError" ||
      error.name === "MongoServerSelectionError";

    if (isDbError) {
      return jsonError(
        "The authentication service is temporarily unavailable. Please try again in a moment.",
        503,
      );
    }

    return jsonError("An unexpected error occurred during sign in. Please try again.", 500);
  }
}
