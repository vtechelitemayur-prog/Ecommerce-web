import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import RefreshSession from "@/models/RefreshSession";
import {
  signAccessToken,
  signRefreshToken,
  hashToken,
} from "@/lib/jwt";
import {
  jsonError,
  getRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
} from "@/lib/auth";

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);

    if (!body) {
      return jsonError("Invalid JSON request body", 400);
    }

    const { email, password } = body;

    if (!email || !password) {
      return jsonError("Email and password are required", 400);
    }

    const normalizedEmail = email.trim().toLowerCase();

    await connectDB();

    // Query user including password field for verification
    const user = await User.findOne({ email: normalizedEmail }).select("+password");

    if (!user) {
      return jsonError("Invalid email or password", 401);
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return jsonError("Invalid email or password", 401);
    }

    // Generate JWT Access & Refresh tokens
    const safeUser = user.toSafeObject();
    const accessToken = signAccessToken({
      userId: safeUser.id,
      role: safeUser.role,
      email: safeUser.email,
      name: safeUser.name,
    });

    const refreshToken = signRefreshToken({
      userId: safeUser.id,
    });

    // Store refresh session in MongoDB with hashed token
    const tokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    await RefreshSession.create({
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

    return response;
  } catch (error) {
    console.error("[Login API Error]:", error);
    return jsonError("An unexpected error occurred during sign in", 500);
  }
}
