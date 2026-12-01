// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { sessions } from "@/lib/db/schema";
import { logout } from "@/lib/actions/auth";
import { createSession } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { resetDb, seedUser, type TestDb } from "@/test/helpers/database";

const { cookieJar, mockRedirect, mockBuildLogoutUrl } = vi.hoisted(() => ({
  cookieJar: new Map<string, string>(),
  // Next.js' redirect() throws to stop execution; mimic that.
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  mockBuildLogoutUrl: vi.fn<(idToken: string | null) => Promise<string | null>>(),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined,
    delete: (name: string) => cookieJar.delete(name),
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("@/lib/auth/oidc", () => ({ buildLogoutUrl: mockBuildLogoutUrl }));
vi.mock("@/lib/db", async () => {
  const { createTestDb } = await import("@/test/helpers/database");
  return { db: await createTestDb() };
});

const testDb = db as unknown as TestDb;
const IDP_LOGOUT =
  "http://localhost:8180/realms/task-app/protocol/openid-connect/logout?id_token_hint=x";

async function signIn(idToken: string | null = "id-token-123") {
  const user = await seedUser(testDb);
  const cookie = await createSession(user.id, idToken);
  cookieJar.set(cookie.name, cookie.value);
  return user;
}

describe("logout", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    cookieJar.clear();
    await resetDb(testDb);
    mockBuildLogoutUrl.mockResolvedValue(IDP_LOGOUT);
  });

  it("ends the session and redirects to the identity provider logout", async () => {
    const user = await signIn();
    const infoSpy = vi.spyOn(logger, "info");

    await expect(logout()).rejects.toThrow(`REDIRECT:${IDP_LOGOUT}`);

    expect(mockBuildLogoutUrl).toHaveBeenCalledWith("id-token-123");
    expect(await testDb.select().from(sessions)).toHaveLength(0);
    expect(cookieJar.has("session")).toBe(false);
    expect(infoSpy).toHaveBeenCalledWith({ userId: user.id }, "User signed out");
  });

  it("only ends the current session", async () => {
    await signIn();
    const other = await seedUser(testDb);
    await createSession(other.id, null);

    await expect(logout()).rejects.toThrow("REDIRECT:");

    const remaining = await testDb.select().from(sessions);
    expect(remaining.map((row) => row.userId)).toEqual([other.id]);
  });

  it("goes to the login page when the provider has no logout endpoint", async () => {
    await signIn();
    mockBuildLogoutUrl.mockResolvedValue(null);

    await expect(logout()).rejects.toThrow("REDIRECT:/login");
  });

  it("still signs out locally when the identity provider is unreachable", async () => {
    await signIn();
    mockBuildLogoutUrl.mockRejectedValue(new TypeError("fetch failed"));
    const warnSpy = vi.spyOn(logger, "warn");

    await expect(logout()).rejects.toThrow("REDIRECT:/login");

    expect(await testDb.select().from(sessions)).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledWith(
      { errorType: "TypeError" },
      "Identity provider logout unavailable"
    );
  });

  it("redirects to the provider logout without an ID token hint when there is no session", async () => {
    const infoSpy = vi.spyOn(logger, "info");

    await expect(logout()).rejects.toThrow(`REDIRECT:${IDP_LOGOUT}`);

    expect(mockBuildLogoutUrl).toHaveBeenCalledWith(null);
    expect(infoSpy).not.toHaveBeenCalled();
  });
});
