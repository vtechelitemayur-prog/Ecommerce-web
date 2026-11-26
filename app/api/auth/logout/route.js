import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import RefreshSession from "@/models/RefreshSession";
import { hashToken } from "@/lib/jwt";
import { REFRESH_COOKIE_NAME } from "@/lib/auth";

export async function POST(request) {
  try {
    const rawRefreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;

    if (rawRefreshToken) {
      await connectDB();
      const tokenHash = hashToken(rawRefreshToken);

      // Revoke the active session in the database
      await RefreshSession.updateOne(
        { tokenHash, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully",
    });

    // Clear the refresh token cookie
    response.cookies.set(REFRESH_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/auth",
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("[Logout API Error]:", error);
    // Still clear the cookie on error to guarantee client signout
    const response = NextResponse.json({
      success: true,
      message: "Logged out",
    });
    response.cookies.delete(REFRESH_COOKIE_NAME);
    return response;
  }
}
