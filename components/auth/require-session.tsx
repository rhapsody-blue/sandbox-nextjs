import { requireUser } from "@/lib/auth/dal";

/**
 * Redirects to the login page when there is no valid session, and renders
 * nothing otherwise. Render it inside `<Suspense fallback={null}>` on pages
 * whose content does not depend on the user, so the page stays part of the
 * static shell (instant navigations) while the session is checked at request
 * time. Server Actions still enforce authentication on their own.
 */
export async function RequireSession() {
  await requireUser();
  return null;
}
