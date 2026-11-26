import jwt from "jsonwebtoken";
import crypto from "crypto";

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_TOKEN_EXPIRES_IN = process.env.ACCESS_TOKEN_EXPIRES_IN || "15m";
const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || "7d";

function getAccessSecret() {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new Error("JWT_ACCESS_SECRET is missing in environment variables");
  }
  return secret;
}

function getRefreshSecret() {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error("JWT_REFRESH_SECRET is missing in environment variables");
  }
  return secret;
}

/**
 * Signs a short-lived Access Token (default 15 minutes)
 * Payload contains safe user identifiers (id, role, email) - NEVER sensitive passwords.
 */
export function signAccessToken(payload) {
  return jwt.sign(
    {
      userId: payload.userId || payload.id || payload._id,
      role: payload.role || "customer",
      email: payload.email,
      name: payload.name,
    },
    getAccessSecret(),
    {
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    }
  );
}

/**
 * Signs a long-lived Refresh Token (default 7 days)
 */
export function signRefreshToken(payload) {
  return jwt.sign(
    {
      userId: payload.userId || payload.id || payload._id,
      tokenId: crypto.randomBytes(16).toString("hex"),
    },
    getRefreshSecret(),
    {
      expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    }
  );
}

/**
 * Verifies the JWT Access Token
 */
export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, getAccessSecret());
  } catch (error) {
    return null;
  }
}

/**
 * Verifies the JWT Refresh Token
 */
export function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, getRefreshSecret());
  } catch (error) {
    return null;
  }
}

/**
 * Securely hashes a token with SHA-256 before persisting in MongoDB
 * Prevents plain-text token exposure even if database is dumped.
 */
export function hashToken(token) {
  if (!token) return "";
  return crypto.createHash("sha256").update(token).digest("hex");
}
