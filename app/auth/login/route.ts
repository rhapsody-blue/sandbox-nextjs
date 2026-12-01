import { NextResponse, type NextRequest } from "next/server";
import {
  getAppUrl,
  isSecureApp,
  LOGIN_TRANSACTION_COOKIE,
  LOGIN_TRANSACTION_MAX_AGE_S,
} from "@/lib/auth/config";
import { startLogin } from "@/lib/auth/oidc";
import { sanitizeReturnTo } from "@/lib/auth/return-to";
import { errorFields, logger } from "@/lib/logger";

/**
 * Starts sign-in: stores PKCE verifier, state, nonce and the return path in a
 * short-lived cookie scoped to the callback, then redirects to the identity
 * provider. This is a GET link target (not a form POST) so that the
 * cross-origin redirect is a plain navigation, unaffected by CSP `form-action`.
 */
export async function GET(request: NextRequest) {
  const returnTo = sanitizeReturnTo(request.nextUrl.searchParams.get("returnTo"));

  try {
    const { url, transaction } = await startLogin(returnTo);
    const response = NextResponse.redirect(url);
    response.cookies.set(LOGIN_TRANSACTION_COOKIE, JSON.stringify(transaction), {
      httpOnly: true,
      secure: isSecureApp(),
      // Lax: the cookie must accompany the top-level redirect back from the
      // identity provider.
      sameSite: "lax",
      path: "/auth/callback",
      maxAge: LOGIN_TRANSACTION_MAX_AGE_S,
    });
    return response;
  } catch (error) {
    logger.error({ ...errorFields(error) }, "Failed to start sign-in");
    return NextResponse.redirect(new URL("/login?reason=unavailable", getAppUrl()));
  }
}
