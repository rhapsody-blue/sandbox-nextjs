import { and, eq, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { LEGACY_USER_ID, users, type User, type UserRole } from "@/lib/db/schema";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class RoleChangeError extends Error {
  override name = "RoleChangeError";
}

/**
 * Sets a user's role. `identifier` is the internal user id or the username
 * (which must match exactly one user). The user must have signed in at least
 * once. The legacy owner can never be changed. Takes effect on the user's
 * next request, because roles are read from the database every time.
 */
export async function setUserRole(
  identifier: string,
  role: UserRole
): Promise<{ user: User; changed: boolean }> {
  const value = identifier.trim();
  if (!value) {
    throw new RoleChangeError("A username or user id is required");
  }

  const matchesIdentifier = UUID_PATTERN.test(value)
    ? or(eq(users.id, value), eq(users.username, value))
    : eq(users.username, value);
  const matches = await db
    .select()
    .from(users)
    .where(and(matchesIdentifier, ne(users.id, LEGACY_USER_ID)));

  if (matches.length === 0) {
    throw new RoleChangeError(
      "No user found. The user must sign in once before a role can be assigned"
    );
  }
  if (matches.length > 1) {
    throw new RoleChangeError(
      "The username matches several users; pass the user id instead"
    );
  }

  const [user] = matches;
  if (user.role === role) {
    return { user, changed: false };
  }

  const [updated] = await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(eq(users.id, user.id))
    .returning();
  return { user: updated, changed: true };
}
