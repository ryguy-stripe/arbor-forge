import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

// Optimistic check only: no cookie means "not signed in", so skip straight to
// the login page. Pages and Server Actions still verify the session themselves.
export function proxy(request: NextRequest) {
  if (request.cookies.get(SESSION_COOKIE)) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/book/:path*", "/appointments/:path*", "/account/:path*", "/admin/:path*"],
};
