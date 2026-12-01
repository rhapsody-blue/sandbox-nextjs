// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SessionState } from "@/lib/auth/session";
import type { User } from "@/lib/db/schema";

const { mockReadSession, mockRedirect } = vi.hoisted(() => ({
  mockReadSession: vi.fn<() => Promise<SessionState>>(),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/lib/auth/session", () => ({ readSession: mockReadSession }));
vi.mock("next/navigation", () => ({ redirect: mockRedirect }));

const user: User = {
  id: "00000000-0000-4000-8000-000000000001",
  issuer: "https://idp.example.test",
  subject: "subject-1",
  username: "alice",
  role: "user",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
};

/** Fresh module per test so React's per-request cache() starts empty. */
async function loadDal() {
  vi.resetModules();
  return import("@/lib/auth/dal");
}

describe("data access layer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the signed-in user", async () => {
    mockReadSession.mockResolvedValue({ status: "active", user, sessionId: "s" });
    const { getCurrentUser, requireUser } = await loadDal();

    expect(await getCurrentUser()).toEqual(user);
    expect(await requireUser()).toEqual(user);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("returns null without a session", async () => {
    mockReadSession.mockResolvedValue({ status: "none" });
    const { getCurrentUser } = await loadDal();

    expect(await getCurrentUser()).toBeNull();
  });

  it("redirects to the login page without a session", async () => {
    mockReadSession.mockResolvedValue({ status: "none" });
    const { requireUser } = await loadDal();

    await expect(requireUser()).rejects.toThrow("REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });

  it("redirects with the expired message when the session expired", async () => {
    mockReadSession.mockResolvedValue({ status: "expired" });
    const { getCurrentUser, requireUser } = await loadDal();

    expect(await getCurrentUser()).toBeNull();
    await expect(requireUser()).rejects.toThrow("REDIRECT:/login?reason=expired");
  });
});
