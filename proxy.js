import { NextResponse } from "next/server";

const PRIVATE_NO_STORE =
  "private, no-store, max-age=0, must-revalidate";

export function proxy() {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", PRIVATE_NO_STORE);
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/api/auth/:path*"],
};
