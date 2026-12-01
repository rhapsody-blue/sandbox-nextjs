// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { sessions, users } from "@/lib/db/schema";
import { SESSION_MAX_LIFETIME_MS } from "@/lib/auth/config";
import type { LoginTransaction, VerifiedLogin } from "@/lib/auth/oidc";
import { hashSessionToken } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { GET as login } from "@/app/auth/login/route";
import { GET as callback } from "@/app/auth/callback/route";
import { resetDb, seedUser, type TestDb } from "@/test/helpers/database";

/**
 * Sign-in route handlers against a real (PGlite) database. The OIDC protocol
 * step is replaced (`lib/auth/oidc.ts` has its own unit tests); everything
 * after it (user upsert, session, cookies, redirects) is real.
 */
const { mockStartLogin, mockCompleteLogin } = vi.hoisted(() => ({
  mockStartLogin: vi.fn(),
  mockCompleteLogin:
    vi.fn<(params: URLSearchParams, tx: LoginTransaction) => Promise<VerifiedLogin>>(),
}));

vi.mock("@/lib/auth/oidc", () => ({
  startLogin: mockStartLogin,
  completeLogin: mockCompleteLogin,
}));
vi.mock("@/lib/db", async () => {
  const { createTestDb } = await import("@/test/helpers/database");
  return { db: await createTestDb() };
});

const testDb = db as unknown as TestDb;
const ISSUER = "http://localhost:8180/realms/task-app";

const transaction: LoginTransaction = {
  codeVerifier: "verifier-123",
  state: "state-123",
  nonce: "nonce-123",
  returnTo: "/tasks/new",
};

const verifiedLogin: VerifiedLogin = {
  issuer: ISSUER,
  subject: "alice-subject",
  username: "alice",
  idToken: "id-token-123",
};

function callbackRequest(
  query: Record<string, string>,
  tx: LoginTransaction | string | null = transaction
) {
  const headers: Record<string, string> = {};
  if (tx !== null) {
    const value = typeof tx === "string" ? tx : JSON.stringify(tx);
    headers.cookie = `auth_tx=${encodeURIComponent(value)}`;
  }
  return new NextRequest(
    `http://localhost:3000/auth/callback?${new URLSearchParams(query)}`,
    { headers }
  );
}

function location(response: Response) {
  return response.headers.get("location");
}

describe("GET /auth/login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    mockStartLogin.mockImplementation(async (returnTo: string) => ({
      url: new URL(`${ISSUER}/protocol/openid-connect/auth?state=state-123`),
      transaction: { ...transaction, returnTo },
    }));
  });

  it("redirects to the identity provider and stores the transaction", async () => {
    const response = await login(
      new NextRequest("http://localhost:3000/auth/login?returnTo=%2Ftasks%2Fnew")
    );

    expect(response.status).toBe(307);
    expect(location(response)).toBe(
      `${ISSUER}/protocol/openid-connect/auth?state=state-123`
    );
    expect(mockStartLogin).toHaveBeenCalledWith("/tasks/new");

    const cookie = response.cookies.get("auth_tx")!;
    expect(JSON.parse(cookie.value)).toEqual(transaction);
    expect(cookie).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/auth/callback",
      maxAge: 600,
      secure: false,
    });
  });

  it("sanitizes the return path before storing it", async () => {
    await login(
      new NextRequest(
        "http://localhost:3000/auth/login?returnTo=https%3A%2F%2Fevil.example%2F"
      )
    );

    expect(mockStartLogin).toHaveBeenCalledWith("/");
  });

  it("reports an unavailable identity provider", async () => {
    mockStartLogin.mockRejectedValue(new TypeError("fetch failed"));
    const errorSpy = vi.spyOn(logger, "error");

    const response = await login(new NextRequest("http://localhost:3000/auth/login"));

    expect(location(response)).toBe("http://localhost:3000/login?reason=unavailable");
    expect(response.cookies.get("auth_tx")).toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith(
      { errorType: "TypeError" },
      "Failed to start sign-in"
    );
  });
});

describe("GET /auth/callback", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    await resetDb(testDb);
    mockCompleteLogin.mockResolvedValue(verifiedLogin);
  });

  it("signs a new user in and returns to the requested page", async () => {
    const infoSpy = vi.spyOn(logger, "info");

    const response = await callback(
      callbackRequest({ code: "code-123", state: "state-123" })
    );

    // Redirect to the stored return path.
    expect(response.status).toBe(307);
    expect(location(response)).toBe("http://localhost:3000/tasks/new");

    // The protocol step received the callback parameters and the transaction.
    const [params, tx] = mockCompleteLogin.mock.calls[0];
    expect(params.get("code")).toBe("code-123");
    expect(tx).toEqual(transaction);

    // A user with the default role was created.
    const [user] = await testDb
      .select()
      .from(users)
      .where(eq(users.subject, "alice-subject"));
    expect(user).toMatchObject({ issuer: ISSUER, username: "alice", role: "user" });

    // A session row holds the hashed cookie token and the ID token.
    const sessionCookie = response.cookies.get("session")!;
    expect(sessionCookie).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: false,
    });
    const [session] = await testDb.select().from(sessions);
    expect(session).toMatchObject({
      id: hashSessionToken(sessionCookie.value),
      userId: user.id,
      idToken: "id-token-123",
    });
    expect(
      session.absoluteExpiresAt.getTime() - session.createdAt.getTime()
    ).toBe(SESSION_MAX_LIFETIME_MS);

    // The single-use transaction cookie is cleared.
    expect(response.cookies.get("auth_tx")).toMatchObject({
      value: "",
      maxAge: 0,
      path: "/auth/callback",
    });

    // The sign-in is logged without tokens.
    expect(infoSpy).toHaveBeenCalledWith({ userId: user.id }, "User signed in");
    expect(JSON.stringify(infoSpy.mock.calls)).not.toMatch(/id-token-123|code-123/);
  });

  it("reuses the existing user and keeps their role on later sign-ins", async () => {
    const admin = await seedUser(testDb, {
      issuer: ISSUER,
      subject: "alice-subject",
      username: "old-name",
      role: "admin",
    });

    await callback(callbackRequest({ code: "code-123", state: "state-123" }));

    const rows = await testDb.select().from(users);
    const alice = rows.filter((row) => row.subject === "alice-subject");
    expect(alice).toEqual([
      expect.objectContaining({ id: admin.id, username: "alice", role: "admin" }),
    ]);
    const [session] = await testDb.select().from(sessions);
    expect(session.userId).toBe(admin.id);
  });

  it("creates a separate session per sign-in", async () => {
    const first = await callback(callbackRequest({ code: "a", state: "state-123" }));
    const second = await callback(callbackRequest({ code: "b", state: "state-123" }));

    expect(first.cookies.get("session")!.value).not.toBe(
      second.cookies.get("session")!.value
    );
    expect(await testDb.select().from(sessions)).toHaveLength(2);
  });

  it("sends a tampered return path home instead", async () => {
    const response = await callback(
      callbackRequest(
        { code: "code-123", state: "state-123" },
        { ...transaction, returnTo: "//evil.example/phish" }
      )
    );

    expect(location(response)).toBe("http://localhost:3000/");
  });

  it.each([
    ["missing", null],
    ["malformed", "not-json"],
    ["incomplete", JSON.stringify({ state: "state-123" })],
  ])("rejects the transaction (%s) without contacting the provider", async (_label, tx) => {
    const warnSpy = vi.spyOn(logger, "warn");

    const response = await callback(
      callbackRequest({ code: "code-123", state: "state-123" }, tx)
    );

    expect(location(response)).toBe("http://localhost:3000/login?reason=failed");
    expect(mockCompleteLogin).not.toHaveBeenCalled();
    expect(response.cookies.get("session")).toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      { reason: "missing_transaction" },
      "Sign-in failed"
    );
  });

  it("handles an error returned by the identity provider", async () => {
    const warnSpy = vi.spyOn(logger, "warn");

    const response = await callback(
      callbackRequest({ error: "access_denied", state: "state-123" })
    );

    expect(location(response)).toBe("http://localhost:3000/login?reason=failed");
    expect(mockCompleteLogin).not.toHaveBeenCalled();
    expect(response.cookies.get("auth_tx")).toMatchObject({ maxAge: 0 });
    expect(warnSpy).toHaveBeenCalledWith(
      { reason: "provider_error", providerError: "access_denied" },
      "Sign-in failed"
    );
  });

  it("creates no user or session when verification fails", async () => {
    mockCompleteLogin.mockRejectedValue(new Error("unexpected nonce secret-detail"));
    const warnSpy = vi.spyOn(logger, "warn");

    const response = await callback(
      callbackRequest({ code: "code-123", state: "state-123" })
    );

    expect(location(response)).toBe("http://localhost:3000/login?reason=failed");
    expect(response.cookies.get("session")).toBeUndefined();
    expect(response.cookies.get("auth_tx")).toMatchObject({ maxAge: 0 });
    expect(await testDb.select().from(sessions)).toHaveLength(0);
    expect(
      (await testDb.select().from(users)).filter((row) => row.subject === "alice-subject")
    ).toHaveLength(0);
    expect(warnSpy).toHaveBeenCalledWith(
      { reason: "verification_failed", errorType: "Error" },
      "Sign-in failed"
    );
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain("secret-detail");
  });
});
