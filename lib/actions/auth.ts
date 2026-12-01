"use server";

import { redirect } from "next/navigation";
import { buildLogoutUrl } from "@/lib/auth/oidc";
import { destroySession } from "@/lib/auth/session";
import { errorFields, logger } from "@/lib/logger";

/**
 * Signs out: deletes the local session first (so the user is signed out even
 * if the identity provider is unreachable), then redirects to the provider's
 * logout so its single sign-on session ends too.
 */
export async function logout() {
  const session = await destroySession();
  if (session) {
    logger.info({ userId: session.userId }, "User signed out");
  }

  let target = "/login";
  try {
    target = (await buildLogoutUrl(session?.idToken ?? null)) ?? target;
  } catch (error) {
    logger.warn({ ...errorFields(error) }, "Identity provider logout unavailable");
  }

  redirect(target);
}
