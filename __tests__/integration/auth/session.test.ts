// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { sessions, users } from "@/lib/db/schema";
import {
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_MAX_LIFETIME_MS,
} from "@/lib/auth/config";
import {
  createSession,
  destroySession,
  hashSessionToken,
  readSession,
} from "@/lib/auth/session";
import { upsertUser } from "@/lib/auth/users";
import { resetDb, seedUser, type TestDb } from "@/test/helpers/database";

const { cookieJar } = vi.hoisted(() => ({ cookieJar: new Map<string, string>() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined,
    delete: (name: string) => cookieJar.delete(name),
  }),
}));
vi.mock("@/lib/db", async () => {
  const { createTestDb } = await import("@/test/helpers/database");
  return { db: await createTestDb() };
});

const testDb = db as unknown as TestDb;
const start = new Date("2026-12-01T00:00:00Z");
const minutes = (n: number) => new Date(start.getTime() + n * 60_000);

async function signIn(userId: string, idToken: string | null = "id-token") {
  const cookie = await createSession(userId, idToken, start);
  cookieJar.set(cookie.name, cookie.value);
  return cookie;
}

async function storedSession() {
  const [row] = await testDb.select().from(sessions);
  return row;
}

describe("sessions", () => {
  beforeEach(async () => {
    cookieJar.clear();
    await resetDb(testDb);
  });

  it("stores only the hash of the cookie token", async () => {
    const user = await seedUser(testDb);
    const cookie = await signIn(user.id);

    const row = await storedSession();
    expect(row.id).toBe(hashSessionToken(cookie.value));
    expect(row.id).not.toBe(cookie.value);
    expect(cookie.value.length).toBeGreaterThanOrEqual(43);
    expect(cookie.name).toBe("session");
    expect(cookie.options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
    });
    expect(cookie.options.expires).toEqual(
      new Date(start.getTime() + SESSION_MAX_LIFETIME_MS)
    );
  });

  it("resolves the signed-in user", async () => {
    const user = await seedUser(testDb, { username: "alice" });
    await signIn(user.id);

    const state = await readSession(minutes(1));

    expect(state).toMatchObject({ status: "active", user: { id: user.id, username: "alice" } });
  });

  it("reports no session without a cookie", async () => {
    expect(await readSession(start)).toEqual({ status: "none" });
  });

  it("reports an unknown token as expired", async () => {
    cookieJar.set("session", "forged-token");

    expect(await readSession(start)).toEqual({ status: "expired" });
  });

  it("extends the idle expiry on activity, but not beyond the absolute limit", async () => {
    const user = await seedUser(testDb);
    await signIn(user.id);

    await readSession(minutes(20));
    expect((await storedSession()).expiresAt).toEqual(
      new Date(minutes(20).getTime() + SESSION_IDLE_TIMEOUT_MS)
    );

    // Activity every 20 minutes keeps the session alive until the hard limit.
    for (let t = 40; t < SESSION_MAX_LIFETIME_MS / 60_000; t += 20) {
      expect((await readSession(minutes(t))).status).toBe("active");
    }
    expect((await storedSession()).expiresAt).toEqual(
      new Date(start.getTime() + SESSION_MAX_LIFETIME_MS)
    );
    expect(
      (await readSession(new Date(start.getTime() + SESSION_MAX_LIFETIME_MS))).status
    ).toBe("expired");
  });

  it("does not write on every request", async () => {
    const user = await seedUser(testDb);
    await signIn(user.id);
    const before = (await storedSession()).expiresAt;

    await readSession(new Date(start.getTime() + 30_000));

    expect((await storedSession()).expiresAt).toEqual(before);
  });

  it("expires after the idle timeout and deletes the row", async () => {
    const user = await seedUser(testDb);
    await signIn(user.id);

    const state = await readSession(
      new Date(start.getTime() + SESSION_IDLE_TIMEOUT_MS)
    );

    expect(state).toEqual({ status: "expired" });
    expect(await testDb.select().from(sessions)).toHaveLength(0);
  });

  it("destroys the session and returns the ID token for logout", async () => {
    const user = await seedUser(testDb);
    await signIn(user.id, "the-id-token");

    expect(await destroySession()).toEqual({ userId: user.id, idToken: "the-id-token" });
    expect(cookieJar.size).toBe(0);
    expect(await testDb.select().from(sessions)).toHaveLength(0);
    expect(await destroySession()).toBeNull();
  });
});

describe("upsertUser", () => {
  beforeEach(async () => {
    await resetDb(testDb);
  });

  it("creates a user with the default role, then updates the username", async () => {
    const identity = { issuer: "https://idp.example.test", subject: "sub-1" };

    const created = await upsertUser({ ...identity, username: "old" });
    const updated = await upsertUser({ ...identity, username: "new" });

    expect(created.role).toBe("user");
    expect(updated.id).toBe(created.id);
    const [row] = await testDb.select().from(users).where(eq(users.id, created.id));
    expect(row.username).toBe("new");
  });

  it("never changes an existing role", async () => {
    const admin = await seedUser(testDb, {
      issuer: "https://idp.example.test",
      subject: "admin-sub",
      role: "admin",
    });

    const user = await upsertUser({
      issuer: "https://idp.example.test",
      subject: "admin-sub",
      username: "admin",
    });

    expect(user).toMatchObject({ id: admin.id, role: "admin" });
  });
});
