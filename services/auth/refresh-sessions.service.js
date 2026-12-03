import connectDB from "@/lib/db";
import RefreshSession from "@/models/RefreshSession";

export async function createRefreshSession(sessionData) {
  await connectDB();
  return RefreshSession.create(sessionData);
}

export async function findRefreshSessionByHash(
  tokenHash,
  { includeRecovery = false } = {},
) {
  await connectDB();
  const query = RefreshSession.findOne({ tokenHash });
  if (includeRecovery) {
    query.select(
      "+replacementTokenRecovery +replacementTokenRecoveryExpiresAt",
    );
  }
  return query;
}

export async function rotateRefreshSession(
  tokenHash,
  replacementTokenHash,
  recovery,
  rotatedAt = new Date(),
) {
  await connectDB();
  return RefreshSession.updateOne(
    {
      tokenHash,
      revokedAt: null,
      replacedByTokenHash: null,
      expiresAt: { $gt: rotatedAt },
    },
    {
      $set: {
        revokedAt: rotatedAt,
        replacedByTokenHash: replacementTokenHash,
        replacementTokenRecovery: recovery.encryptedToken,
        replacementTokenRecoveryExpiresAt: recovery.expiresAt,
      },
    },
  );
}

export async function clearExpiredRefreshTokenRecoveries(now = new Date()) {
  await connectDB();
  return RefreshSession.updateMany(
    {
      replacementTokenRecoveryExpiresAt: { $lte: now },
      replacementTokenRecovery: { $ne: null },
    },
    {
      $unset: {
        replacementTokenRecovery: 1,
        replacementTokenRecoveryExpiresAt: 1,
      },
    },
  );
}

export async function revokeRefreshSession(tokenHash) {
  await connectDB();
  return RefreshSession.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllRefreshSessions(userId) {
  await connectDB();
  return RefreshSession.updateMany(
    { user: userId },
    { $set: { revokedAt: new Date() } },
  );
}
