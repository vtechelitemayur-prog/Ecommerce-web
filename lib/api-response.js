import { NextResponse } from "next/server";
import { REFRESH_COOKIE_NAME } from "@/constants/auth";

export function getRefreshCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    name: REFRESH_COOKIE_NAME,
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  };
}

export function clearRefreshCookies(response) {
  const isProd = process.env.NODE_ENV === "production";

  response.cookies.set(REFRESH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  clearLegacyRefreshCookie(response);

  return response;
}

export function clearLegacyRefreshCookie(response) {
  const isProd = process.env.NODE_ENV === "production";
  const attributes = [
    `${REFRESH_COOKIE_NAME}=`,
    "Path=/api/auth",
    "Max-Age=0",
    "HttpOnly",
    "SameSite=Strict",
  ];

  if (isProd) attributes.push("Secure");

  response.headers.append("Set-Cookie", attributes.join("; "));
}

export function jsonError(message, status = 400, extra = {}) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      ...extra,
    },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      },
    },
  );
}

export function jsonSuccess(data, status = 200) {
  return NextResponse.json(
    {
      success: true,
      ...data,
    },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      },
    },
  );
}
