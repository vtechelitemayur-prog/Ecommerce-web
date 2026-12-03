import { NextResponse } from "next/server";
import { hashToken } from "@/lib/jwt";
import { revokeRefreshSession } from "@/services/auth/refresh-sessions.service";
import { REFRESH_COOKIE_NAME } from "@/constants/auth";
import { clearRefreshCookies } from "@/lib/api-response";

export async function POST(request) {
  try {
    const rawRefreshToken = request.cookies.get(REFRESH_COOKIE_NAME)?.value;

    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);

      // Revoke the active session in the database
      await revokeRefreshSession(tokenHash);
    }

    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully",
    });

    return clearRefreshCookies(response);
  } catch (error) {
    console.error("[Logout API Error]:", error);
    const response = NextResponse.json(
      {
        success: false,
        error: "Could not revoke the server session. The refresh cookie was cleared.",
      },
      { status: 500 },
    );
    return clearRefreshCookies(response);
  }
}
