import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

/**
 * Creates the user on first sign-in, or refreshes the username, and returns
 * the row. New users get the default `user` role; roles are never taken from
 * the identity provider.
 */
export async function upsertUser(identity: {
  issuer: string;
  subject: string;
  username: string | null;
}) {
  const [user] = await db
    .insert(users)
    .values(identity)
    .onConflictDoUpdate({
      target: [users.issuer, users.subject],
      set: { username: identity.username, updatedAt: new Date() },
    })
    .returning();
  return user;
}
