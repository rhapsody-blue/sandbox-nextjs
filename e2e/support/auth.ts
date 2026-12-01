import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import type { UserRole } from "@/lib/db/schema";
import { setDefaultTaskOwner, sql } from "./db";

const BASE_URL = `http://localhost:${process.env.PORT ?? 3000}`;
// APP_URL is plain HTTP in E2E, so the app uses the unprefixed cookie name.
export const SESSION_COOKIE = "session";

interface SignInOptions {
  username?: string;
  role?: UserRole;
  /** Idle expiry relative to now; negative values create an expired session. */
  expiresInMs?: number;
}

/**
 * Signs the browser context in without the identity provider: inserts a user
 * and a session row directly and sets the session cookie. Returns the user id.
 * Tasks seeded afterwards with `seedTask()` belong to this user by default.
 * Signing in again in the same context replaces the session cookie.
 */
export async function signIn(
  context: BrowserContext,
  { username = "e2e-user", role = "user", expiresInMs = 30 * 60_000 }: SignInOptions = {}
) {
  const [user] = await sql<{ id: string }[]>`
    INSERT INTO users (issuer, subject, username, role)
    VALUES ('https://idp.e2e.test', ${randomUUID()}, ${username}, ${role})
    RETURNING id
  `;
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await sql`
    INSERT INTO sessions (id, user_id, expires_at, absolute_expires_at)
    VALUES (
      ${createHash("sha256").update(token).digest("hex")},
      ${user.id},
      ${new Date(now + expiresInMs)},
      ${new Date(now + 10 * 60 * 60_000)}
    )
  `;
  setDefaultTaskOwner(user.id);
  await context.addCookies([
    { name: SESSION_COOKIE, value: token, url: BASE_URL, httpOnly: true, sameSite: "Lax" },
  ]);
  return user.id;
}

export async function countSessions(): Promise<number> {
  const [row] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM sessions
  `;
  return row.count;
}
