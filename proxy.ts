import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookieName } from "@/lib/auth/config";
import { isAuthPath } from "@/lib/auth/return-to";

/**
 * Optimistic authentication check: requests without a session cookie are sent
 * to the login page, remembering where they were going. This only looks at
 * the cookie's presence; the session itself is validated by `requireUser()`
 * in pages and Server Actions (`lib/auth/dal.ts`).
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isAuthPath(pathname) || request.cookies.has(getSessionCookieName())) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/") {
    loginUrl.searchParams.set("returnTo", `${pathname}${search}`);
  }
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Skip static assets and metadata files.
  matcher: ["/((?!_next/static|_next/image|icon.svg|robots.txt|favicon.ico).*)"],
};
