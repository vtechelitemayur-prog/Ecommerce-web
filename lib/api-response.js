import { NextResponse } from "next/server";
import { REFRESH_COOKIE_NAME } from "@/constants/auth";

export function getRefreshCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    name: REFRESH_COOKIE_NAME,
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60,
  };
}

export function jsonError(message, status = 400, extra = {}) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      ...extra,
    },
    { status },
  );
}

export function jsonSuccess(data, status = 200) {
  return NextResponse.json(
    {
      success: true,
      ...data,
    },
    { status },
  );
}
