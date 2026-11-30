import connectDB from "@/lib/db";
import RefreshSession from "@/models/RefreshSession";

export async function createRefreshSession(sessionData) {
  await connectDB();
  return RefreshSession.create(sessionData);
}

export async function findRefreshSessionByHash(tokenHash) {
  await connectDB();
  return RefreshSession.findOne({ tokenHash });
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
