import { NextResponse } from "next/server";
import {
  hashToken,
  signAccessToken,
  verifyRefreshToken,
} from "@/lib/jwt";
import {
  decryptRefreshTokenForRecovery,
  encryptRefreshTokenForRecovery,
} from "@/lib/refresh-token-recovery";
import { findUserById } from "@/services/users/users.service";
import {
  clearExpiredRefreshTokenRecoveries,
  createRefreshSession,
  findRefreshSessionByHash,
  revokeAllRefreshSessions,
  revokeRefreshSession,
  rotateRefreshSession,
} from "@/services/auth/refresh-sessions.service";
import { issueAuthTokens } from "@/services/auth/auth.service";
import {
  jsonError,
  getRefreshCookieOptions,
  clearRefreshCookies,
  clearLegacyRefreshCookie,
} from "@/lib/api-response";
import { REFRESH_COOKIE_NAME } from "@/constants/auth";
import { buildUserAccess } from "@/services/rbac/roles.service";

const ROTATION_RECOVERY_GRACE_MS = 30_000;

function createRefreshResponse(user, refreshToken, accessToken = signAccessToken(user)) {
  const response = NextResponse.json({
    success: true,
    accessToken,
    user,
  });

  response.cookies.set(
    REFRESH_COOKIE_NAME,
    refreshToken,
    getRefreshCookieOptions(),
  );
  clearLegacyRefreshCookie(response);

  return response;
}

async function recoverRotatedToken(session, userId) {
  const expiresAt = session.replacementTokenRecoveryExpiresAt;
  if (
    !session.replacementTokenRecovery ||
    !expiresAt ||
    new Date(expiresAt).getTime() <= Date.now()
  ) {
    return null;
  }

  const replacementSession = await findRefreshSessionByHash(
    session.replacedByTokenHash,
  );
  if (
    !replacementSession ||
    !replacementSession.isValid() ||
    replacementSession.user.toString() !== userId
  ) {
    return null;
  }

  const binding = {
    previousSessionId: session._id.toString(),
    previousTokenHash: session.tokenHash,
    replacementSessionId: replacementSession._id.toString(),
    replacementTokenHash: replacementSession.tokenHash,
    userId,
    expiresAt,
  };
  const recoveredToken = decryptRefreshTokenForRecovery(
    session.replacementTokenRecovery,
    binding,
  );
  if (
    !recoveredToken ||
    hashToken(recoveredToken) !== replacementSession.tokenHash
  ) {
    return null;
  }

  const decodedReplacement = verifyRefreshToken(recoveredToken);
  if (
    !decodedReplacement ||
    typeof decodedReplacement !== "object" ||
    decodedReplacement.userId !== userId
  ) {
    return null;
  }

  const user = await findUserById(userId);
  if (
    !user ||
    user.isActive === false ||
    user._id.toString() !== replacementSession.user.toString()
  ) {
    return null;
  }

  return createRefreshResponse(await buildUserAccess(user), recoveredToken);
}

async function rejectReusedToken(userId) {
  console.warn(`[Security Alert] Reused refresh token detected for user ${userId}.`);
  await revokeAllRefreshSessions(userId);
  return clearRefreshCookies(
    jsonError(
      "Refresh token reuse detected. Please sign in again.",
      403,
      { code: "REFRESH_REUSE_DETECTED" },
    ),
  );
}

export async function POST(request) {
  try {
    const rawRefreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;

    if (!rawRefreshToken) {
      return jsonError("No refresh token provided", 401);
    }

    const decoded = verifyRefreshToken(rawRefreshToken);
    if (
      !decoded ||
      typeof decoded !== "object" ||
      !decoded.userId
    ) {
      return clearRefreshCookies(
        jsonError("Invalid or expired refresh token. Please sign in again.", 401),
      );
    }

    const incomingHash = hashToken(rawRefreshToken);
    await clearExpiredRefreshTokenRecoveries();
    const existingSession = await findRefreshSessionByHash(incomingHash);

    if (!existingSession || existingSession.user.toString() !== decoded.userId) {
      return clearRefreshCookies(
        jsonError("Refresh session expired or invalid. Please sign in.", 401),
      );
    }

    if (existingSession.replacedByTokenHash) {
      const sessionWithRecovery = await findRefreshSessionByHash(
        incomingHash,
        { includeRecovery: true },
      );
      const recoveredResponse = sessionWithRecovery
        ? await recoverRotatedToken(sessionWithRecovery, decoded.userId)
        : null;
      if (recoveredResponse) {
        return recoveredResponse;
      }

      return rejectReusedToken(decoded.userId);
    }

    if (!existingSession.isValid()) {
      return clearRefreshCookies(
        jsonError("Refresh session expired or invalid. Please sign in.", 401),
      );
    }

    const user = await findUserById(decoded.userId);
    if (
      !user ||
      user.isActive === false ||
      user._id.toString() !== existingSession.user.toString()
    ) {
      if (user?.isActive === false) {
        await revokeAllRefreshSessions(user._id);
      }
      return clearRefreshCookies(
        jsonError("User account no longer exists", 401),
      );
    }

    const safeUser = await buildUserAccess(user);
    const { accessToken, refreshToken } = issueAuthTokens(safeUser);
    const newHash = hashToken(refreshToken);
    const rotatedAt = new Date();
    const recoveryExpiresAt = new Date(
      rotatedAt.getTime() + ROTATION_RECOVERY_GRACE_MS,
    );
    const replacementSessionExpiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    );

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    const replacementSession = await createRefreshSession({
      user: user._id,
      tokenHash: newHash,
      expiresAt: replacementSessionExpiresAt,
      ipAddress: ip,
      userAgent,
    });

    const recoveryBinding = {
      previousSessionId: existingSession._id.toString(),
      previousTokenHash: incomingHash,
      replacementSessionId: replacementSession._id.toString(),
      replacementTokenHash: newHash,
      userId: user._id.toString(),
      expiresAt: recoveryExpiresAt,
    };
    let encryptedToken;
    try {
      encryptedToken = encryptRefreshTokenForRecovery(
        refreshToken,
        recoveryBinding,
      );
    } catch (error) {
      await revokeRefreshSession(newHash);
      throw error;
    }

    const rotation = await rotateRefreshSession(
      incomingHash,
      newHash,
      {
        encryptedToken,
        expiresAt: recoveryExpiresAt,
      },
      rotatedAt,
    );

    if (rotation.modifiedCount !== 1) {
      await revokeRefreshSession(newHash);

      const winningSession = await findRefreshSessionByHash(
        incomingHash,
        { includeRecovery: true },
      );
      if (
        winningSession?.replacedByTokenHash &&
        winningSession.user.toString() === decoded.userId
      ) {
        const recoveredResponse = await recoverRotatedToken(
          winningSession,
          decoded.userId,
        );
        if (recoveredResponse) {
          return recoveredResponse;
        }
        return rejectReusedToken(decoded.userId);
      }

      return clearRefreshCookies(
        jsonError("Refresh session expired or invalid. Please sign in.", 401),
      );
    }

    return createRefreshResponse(safeUser, refreshToken, accessToken);
  } catch (error) {
    console.error("[Refresh API Error]:", error.message);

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
