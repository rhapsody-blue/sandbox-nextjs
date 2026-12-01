import { cache } from "react";
import { redirect } from "next/navigation";
import { readSession } from "@/lib/auth/session";
import type { User } from "@/lib/db/schema";

/**
 * Data Access Layer entry points for authentication. Every page, query and
 * Server Action that touches user data must go through these; `proxy.ts` only
 * performs an optimistic cookie check.
 */

/** The session state, resolved once per request. */
export const getSessionState = cache(() => readSession());

/** The signed-in user, or `null`. */
export async function getCurrentUser(): Promise<User | null> {
  const state = await getSessionState();
  return state.status === "active" ? state.user : null;
}

/**
 * The signed-in user. Redirects to the login page otherwise, with the
 * "session expired" message when a session cookie was present.
 */
export async function requireUser(): Promise<User> {
  const state = await getSessionState();
  if (state.status === "active") {
    return state.user;
  }
  redirect(state.status === "expired" ? "/login?reason=expired" : "/login");
}
