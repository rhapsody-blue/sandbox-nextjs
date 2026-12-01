// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { LEGACY_USER_ID } from "@/lib/db/schema";
import { RoleChangeError, setUserRole } from "@/lib/auth/roles";
import { resetDb, seedUser, type TestDb } from "@/test/helpers/database";

vi.mock("@/lib/db", async () => {
  const { createTestDb } = await import("@/test/helpers/database");
  return { db: await createTestDb() };
});

const testDb = db as unknown as TestDb;

describe("setUserRole", () => {
  beforeEach(async () => {
    await resetDb(testDb);
  });

  it("grants and revokes the admin role by username", async () => {
    await seedUser(testDb, { username: "alice" });

    const granted = await setUserRole("alice", "admin");
    expect(granted).toMatchObject({ changed: true, user: { username: "alice", role: "admin" } });

    const again = await setUserRole("alice", "admin");
    expect(again.changed).toBe(false);

    const revoked = await setUserRole("alice", "user");
    expect(revoked).toMatchObject({ changed: true, user: { role: "user" } });
  });

  it("accepts the user id", async () => {
    const user = await seedUser(testDb);

    expect((await setUserRole(user.id, "admin")).user.role).toBe("admin");
  });

  it("rejects unknown users", async () => {
    await expect(setUserRole("nobody", "admin")).rejects.toThrow(RoleChangeError);
  });

  it("rejects an ambiguous username", async () => {
    await seedUser(testDb, { issuer: "https://a.example.test", username: "same" });
    await seedUser(testDb, { issuer: "https://b.example.test", username: "same" });

    await expect(setUserRole("same", "admin")).rejects.toThrow("several users");
  });

  it("never changes the legacy owner", async () => {
    await expect(setUserRole(LEGACY_USER_ID, "admin")).rejects.toThrow(RoleChangeError);
    await expect(setUserRole("legacy-unassigned", "admin")).rejects.toThrow(RoleChangeError);
  });
});
