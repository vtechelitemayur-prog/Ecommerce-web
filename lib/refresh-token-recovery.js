import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "crypto";

function getRecoveryKey() {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error("JWT_REFRESH_SECRET is missing in environment variables");
  }

  return Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(secret, "utf8"),
      Buffer.from("mayur-poshak-refresh-recovery-salt-v1"),
      Buffer.from("aes-256-gcm"),
      32,
    ),
  );
}

function getRecoveryAad(binding) {
  const expiresAt = new Date(binding.expiresAt).getTime();
  const values = [
    binding.previousSessionId,
    binding.previousTokenHash,
    binding.replacementSessionId,
    binding.replacementTokenHash,
    binding.userId,
  ];

  if (!Number.isFinite(expiresAt) || values.some((value) => !value)) {
    throw new Error("Invalid refresh-token recovery binding");
  }

  return Buffer.from(
    JSON.stringify({
      version: 1,
      previousSessionId: String(binding.previousSessionId),
      previousTokenHash: String(binding.previousTokenHash),
      replacementSessionId: String(binding.replacementSessionId),
      replacementTokenHash: String(binding.replacementTokenHash),
      userId: String(binding.userId),
      expiresAt,
    }),
    "utf8",
  );
}

export function encryptRefreshTokenForRecovery(token, binding) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getRecoveryKey(), iv);
  cipher.setAAD(getRecoveryAad(binding));

  const ciphertext = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);

  return JSON.stringify({
    version: 1,
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
  });
}

export function decryptRefreshTokenForRecovery(encryptedToken, binding) {
  const expiresAt = new Date(binding.expiresAt).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return null;
  }

  let envelope;
  try {
    envelope = JSON.parse(encryptedToken);
  } catch {
    return null;
  }

  if (
    envelope?.version !== 1 ||
    typeof envelope.iv !== "string" ||
    typeof envelope.tag !== "string" ||
    typeof envelope.ciphertext !== "string"
  ) {
    return null;
  }

  const iv = Buffer.from(envelope.iv, "base64url");
  const tag = Buffer.from(envelope.tag, "base64url");
  const ciphertext = Buffer.from(envelope.ciphertext, "base64url");
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    return null;
  }

  const decipher = createDecipheriv("aes-256-gcm", getRecoveryKey(), iv);
  decipher.setAAD(getRecoveryAad(binding));
  decipher.setAuthTag(tag);

  const plaintext = decipher.update(ciphertext);
  try {
    return Buffer.concat([plaintext, decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
