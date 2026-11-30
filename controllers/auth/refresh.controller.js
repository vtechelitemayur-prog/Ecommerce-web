import { NextResponse } from "next/server";
import {
  verifyRefreshToken,
  hashToken,
} from "@/lib/jwt";
import { findUserById } from "@/services/users/users.service";
import {
  createRefreshSession,
  findRefreshSessionByHash,
  revokeAllRefreshSessions,
} from "@/services/auth/refresh-sessions.service";
import { issueAuthTokens } from "@/services/auth/auth.service";
import {
  jsonError,
  getRefreshCookieOptions,
} from "@/lib/api-response";
import { REFRESH_COOKIE_NAME } from "@/constants/auth";

export async function POST(request) {
  try {
    const rawRefreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;

    if (!rawRefreshToken) {
      return jsonError("No refresh token provided", 401);
    }

    // Verify token signature and expiration
    const decoded = verifyRefreshToken(rawRefreshToken);
    if (!decoded || !decoded.userId) {
      const response = jsonError("Invalid or expired refresh token. Please sign in again.", 401);
      response.cookies.delete(REFRESH_COOKIE_NAME);
      return response;
    }

    const incomingHash = hashToken(rawRefreshToken);
    const existingSession = await findRefreshSessionByHash(incomingHash);

    // REUSE DETECTION:
    // If the session was already replaced or revoked, someone may be reusing a stolen token!
    if (existingSession && (existingSession.revokedAt || existingSession.replacedByTokenHash)) {
      console.warn(
        `[Security Alert] Refresh token reuse detected for user ${decoded.userId}. Revoking all sessions.`
      );
      // Revoke all active sessions for this user for security
      await revokeAllRefreshSessions(decoded.userId);

      const response = jsonError(
        "Compromised session detected. All sessions revoked. Please sign in again.",
        403
      );
      response.cookies.delete(REFRESH_COOKIE_NAME);
      return response;
    }

    // If session doesn't exist at all or is expired
    if (!existingSession || new Date(existingSession.expiresAt) <= new Date()) {
      const response = jsonError("Refresh session expired or invalid. Please sign in.", 401);
      response.cookies.delete(REFRESH_COOKIE_NAME);
      return response;
    }

    // Fetch user details
    const user = await findUserById(existingSession.user);
    if (!user) {
      const response = jsonError("User account no longer exists", 401);
      response.cookies.delete(REFRESH_COOKIE_NAME);
      return response;
    }

    // ROTATION: Issue new Access Token AND new Refresh Token
    const safeUser = {
      id: user._id.toString(),
      _id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const { accessToken: newAccessToken, refreshToken: newRefreshToken } =
      issueAuthTokens(safeUser);

    const newHash = hashToken(newRefreshToken);
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    // Create new rotated session
    await createRefreshSession({
      user: user._id,
      tokenHash: newHash,
      expiresAt: newExpiresAt,
      ipAddress: ip,
      userAgent,
    });

    // Mark previous session as rotated
    existingSession.replacedByTokenHash = newHash;
    existingSession.revokedAt = new Date();
    await existingSession.save();

    // Prepare response with updated HttpOnly cookie
    const response = NextResponse.json({
      success: true,
      accessToken: newAccessToken,
      user: safeUser,
    });

    response.cookies.set(
      REFRESH_COOKIE_NAME,
      newRefreshToken,
      getRefreshCookieOptions()
    );

    return response;
  } catch (error) {
    console.error("[Refresh API Error]:", error.message);

    // Distinguish database connectivity problems from token/auth errors.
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

    return jsonError("Failed to refresh authentication session. Please sign in again.", 500);
  }
}
