import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import RefreshSession from "@/models/RefreshSession";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} from "@/lib/jwt";
import {
  jsonError,
  getRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
} from "@/lib/auth";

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

    await connectDB();

    const incomingHash = hashToken(rawRefreshToken);
    const existingSession = await RefreshSession.findOne({
      tokenHash: incomingHash,
    });

    // REUSE DETECTION:
    // If the session was already replaced or revoked, someone may be reusing a stolen token!
    if (existingSession && (existingSession.revokedAt || existingSession.replacedByTokenHash)) {
      console.warn(
        `[Security Alert] Refresh token reuse detected for user ${decoded.userId}. Revoking all sessions.`
      );
      // Revoke all active sessions for this user for security
      await RefreshSession.updateMany(
        { user: decoded.userId },
        { $set: { revokedAt: new Date() } }
      );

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
    const user = await User.findById(existingSession.user).lean();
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

    const newAccessToken = signAccessToken({
      userId: safeUser.id,
      role: safeUser.role,
      email: safeUser.email,
      name: safeUser.name,
    });

    const newRefreshToken = signRefreshToken({
      userId: safeUser.id,
    });

    const newHash = hashToken(newRefreshToken);
    const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    // Create new rotated session
    await RefreshSession.create({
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
    console.error("[Refresh API Error]:", error);
    return jsonError("Failed to refresh authentication session", 500);
  }
}
