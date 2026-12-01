import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { sessions, users, type User } from "@/lib/db/schema";
import {
  getSessionCookieName,
  isSecureApp,
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_MAX_LIFETIME_MS,
  SESSION_TOUCH_INTERVAL_MS,
} from "@/lib/auth/config";

/**
 * Database-backed sessions. The cookie holds a random token; the database
 * stores only its SHA-256 hash.
 */

export type SessionState =
  | { status: "none" }
  | { status: "expired" }
  | { status: "active"; user: User; sessionId: string };

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: isSecureApp(),
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

/**
 * Creates a session row and returns the cookie to set. Route Handlers set it
 * on their response.
 */
export async function createSession(
  userId: string,
  idToken: string | null,
  now = new Date()
) {
  const token = randomBytes(32).toString("base64url");
  const absoluteExpiresAt = new Date(now.getTime() + SESSION_MAX_LIFETIME_MS);
  await db.insert(sessions).values({
    id: hashSessionToken(token),
    userId,
    idToken,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_IDLE_TIMEOUT_MS),
    absoluteExpiresAt,
  });
  return {
    name: getSessionCookieName(),
    value: token,
    options: sessionCookieOptions(absoluteExpiresAt),
  };
}

/**
 * Resolves the session cookie. Extends the idle expiry on activity (at most
 * once per `SESSION_TOUCH_INTERVAL_MS`) and deletes expired rows. Works in
 * Server Components, which cannot modify cookies: an expired cookie is left in
 * place and reported as `expired`.
 *
 * Expiry is judged by the database clock (`now()`), not `new Date()`: with
 * Cache Components, reading the JavaScript clock while a route is prerendered
 * (including runtime prefetches, which have cookies) is an error. `at`
 * overrides the clock in tests.
 */
export async function readSession(at?: Date): Promise<SessionState> {
  const token = (await cookies()).get(getSessionCookieName())?.value;
  if (!token) {
    return { status: "none" };
  }

  const sessionId = hashSessionToken(token);
  const [row] = await db
    .select({
      session: sessions,
      user: users,
      dbNow: sql<Date>`now()`.mapWith(sessions.expiresAt),
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, sessionId));

  if (!row) {
    return { status: "expired" };
  }

  const { session, user } = row;
  const now = at ?? row.dbNow;
  if (now >= session.expiresAt || now >= session.absoluteExpiresAt) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
    return { status: "expired" };
  }

  const idleExpiry = Math.min(
    now.getTime() + SESSION_IDLE_TIMEOUT_MS,
    session.absoluteExpiresAt.getTime()
  );
  if (idleExpiry - session.expiresAt.getTime() >= SESSION_TOUCH_INTERVAL_MS) {
    await db
      .update(sessions)
      .set({ expiresAt: new Date(idleExpiry) })
      .where(eq(sessions.id, sessionId));
  }

  return { status: "active", user, sessionId };
}

/**
 * Deletes the current session and its cookie. Returns the stored ID token
 * (for the provider logout) and the user id, if there was a session. Only
 * callable where cookies can be modified (Server Actions, Route Handlers).
 */
export async function destroySession() {
  const cookieStore = await cookies();
  const name = getSessionCookieName();
  const token = cookieStore.get(name)?.value;
  cookieStore.delete(name);
  if (!token) {
    return null;
  }

  const [deleted] = await db
    .delete(sessions)
    .where(eq(sessions.id, hashSessionToken(token)))
    .returning({ userId: sessions.userId, idToken: sessions.idToken });
  return deleted ?? null;
}
