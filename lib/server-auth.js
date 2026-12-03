import { cookies } from "next/headers";
import { connection } from "next/server";
import { REFRESH_COOKIE_NAME } from "@/constants/auth";
import {
  decryptRefreshTokenForRecovery,
} from "@/lib/refresh-token-recovery";
import {
  verifyRefreshToken,
  hashToken,
} from "@/lib/jwt";
import { findRefreshSessionByHash } from "@/services/auth/refresh-sessions.service";
import { findUserById } from "@/services/users/users.service";
import { buildUserAccess } from "@/services/rbac/roles.service";

export async function getRequestSession() {
  await connection();

  const rawRefreshToken = (await cookies()).get(REFRESH_COOKIE_NAME)?.value;

  if (!rawRefreshToken) {
    return { hasRefreshToken: false, user: null };
  }

  const decoded = verifyRefreshToken(rawRefreshToken);
  if (!decoded || typeof decoded !== "object" || !decoded.userId) {
    return { hasRefreshToken: true, user: null };
  }

  let refreshSession = await findRefreshSessionByHash(
    hashToken(rawRefreshToken),
  );
  if (!refreshSession || refreshSession.user.toString() !== decoded.userId) {
    return { hasRefreshToken: true, user: null };
  }

  if (!refreshSession.isValid()) {
    if (!refreshSession.replacedByTokenHash) {
      return { hasRefreshToken: true, user: null };
    }

    const rotatedSession = await findRefreshSessionByHash(
      hashToken(rawRefreshToken),
      { includeRecovery: true },
    );
    if (
      !rotatedSession?.replacementTokenRecovery ||
      !rotatedSession.replacementTokenRecoveryExpiresAt
    ) {
      return { hasRefreshToken: true, user: null };
    }

    const replacementSession = await findRefreshSessionByHash(
      rotatedSession.replacedByTokenHash,
    );
    if (
      !replacementSession ||
      !replacementSession.isValid() ||
      replacementSession.user.toString() !== decoded.userId
    ) {
      return { hasRefreshToken: true, user: null };
    }

    const binding = {
      previousSessionId: rotatedSession._id.toString(),
      previousTokenHash: rotatedSession.tokenHash,
      replacementSessionId: replacementSession._id.toString(),
      replacementTokenHash: replacementSession.tokenHash,
      userId: decoded.userId,
      expiresAt: rotatedSession.replacementTokenRecoveryExpiresAt,
    };
    const recoveredToken = decryptRefreshTokenForRecovery(
      rotatedSession.replacementTokenRecovery,
      binding,
    );
    const recoveredPayload = recoveredToken
      ? verifyRefreshToken(recoveredToken)
      : null;

    if (
      !recoveredPayload ||
      typeof recoveredPayload !== "object" ||
      recoveredPayload.userId !== decoded.userId ||
      hashToken(recoveredToken) !== replacementSession.tokenHash
    ) {
      return { hasRefreshToken: true, user: null };
    }

    refreshSession = replacementSession;
  }

  const user = await findUserById(decoded.userId);
  if (
    !user ||
    user.isActive === false ||
    user._id.toString() !== refreshSession.user.toString()
  ) {
    return { hasRefreshToken: true, user: null };
  }

  return {
    hasRefreshToken: true,
    user: await buildUserAccess(user),
  };
}
