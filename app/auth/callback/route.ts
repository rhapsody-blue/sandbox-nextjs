import { NextResponse, type NextRequest } from "next/server";
import { getAppUrl, LOGIN_TRANSACTION_COOKIE } from "@/lib/auth/config";
import { completeLogin, type LoginTransaction } from "@/lib/auth/oidc";
import { sanitizeReturnTo } from "@/lib/auth/return-to";
import { createSession } from "@/lib/auth/session";
import { upsertUser } from "@/lib/auth/users";
import { errorFields, logger } from "@/lib/logger";

function parseTransaction(value: string | undefined): LoginTransaction | null {
  if (!value) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      ["codeVerifier", "state", "nonce", "returnTo"].every(
        (key) => typeof (parsed as Record<string, unknown>)[key] === "string"
      )
    ) {
      return parsed as LoginTransaction;
    }
  } catch {
    // Treated as a missing transaction below.
  }
  return null;
}

function redirectTo(path: string) {
  const response = NextResponse.redirect(new URL(path, getAppUrl()));
  // The transaction is single-use, whatever the outcome.
  response.cookies.set(LOGIN_TRANSACTION_COOKIE, "", {
    path: "/auth/callback",
    maxAge: 0,
  });
  return response;
}

/**
 * Completes sign-in: verifies the authorization response and ID token,
 * creates or updates the user, and starts a session.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const transaction = parseTransaction(
    request.cookies.get(LOGIN_TRANSACTION_COOKIE)?.value
  );

  if (!transaction) {
    logger.warn({ reason: "missing_transaction" }, "Sign-in failed");
    return redirectTo("/login?reason=failed");
  }
  if (params.has("error")) {
    // e.g. access_denied when the user cancels at the identity provider.
    logger.warn(
      { reason: "provider_error", providerError: params.get("error") },
      "Sign-in failed"
    );
    return redirectTo("/login?reason=failed");
  }

  try {
    const login = await completeLogin(params, transaction);
    const user = await upsertUser(login);
    const cookie = await createSession(user.id, login.idToken);

    logger.info({ userId: user.id }, "User signed in");
    const response = redirectTo(sanitizeReturnTo(transaction.returnTo));
    response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
  } catch (error) {
    logger.warn({ reason: "verification_failed", ...errorFields(error) }, "Sign-in failed");
    return redirectTo("/login?reason=failed");
  }
}
