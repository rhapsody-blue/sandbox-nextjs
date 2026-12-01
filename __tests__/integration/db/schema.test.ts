// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { LEGACY_USER_ID, sessions, tasks, users } from "@/lib/db/schema";
import {
  createTestDb,
  resetDb,
  seedTasks,
  seedUser,
  type TestDb,
} from "@/test/helpers/database";

function migrationStatements(file: string) {
  return readFileSync(`./drizzle/${file}`, "utf8")
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

describe("migration 0001 (users, sessions, task owner)", () => {
  it("assigns existing tasks to the legacy owner", async () => {
    const client = new PGlite();
    for (const statement of migrationStatements("0000_smiling_stick.sql")) {
      await client.exec(statement);
    }
    await client.exec(`INSERT INTO tasks (title) VALUES ('Before ownership')`);

    for (const statement of migrationStatements(
      "0001_add_users_sessions_task_owner.sql"
    )) {
      await client.exec(statement);
    }

    const { rows } = await client.query<{ owner_id: string; issuer: string }>(
      `SELECT t.owner_id, u.issuer FROM tasks t JOIN users u ON u.id = t.owner_id`
    );
    expect(rows).toEqual([
      { owner_id: LEGACY_USER_ID, issuer: "urn:sandbox-nextjs:legacy" },
    ]);
    await client.close();
  });
});

describe("users, sessions and task ownership", () => {
  let db: TestDb;

  beforeEach(async () => {
    db ??= await createTestDb();
    await resetDb(db);
  });

  it("keeps the legacy owner across resets", async () => {
    const legacy = await db.query.users.findFirst({
      where: eq(users.id, LEGACY_USER_ID),
    });

    expect(legacy).toMatchObject({ subject: "legacy-unassigned", role: "user" });
  });

  it("defaults new users to the user role", async () => {
    const user = await seedUser(db);

    expect(user.role).toBe("user");
  });

  it("rejects a duplicate issuer and subject pair", async () => {
    await seedUser(db, { issuer: "https://idp.example.test", subject: "same" });

    await expect(
      seedUser(db, { issuer: "https://idp.example.test", subject: "same" })
    ).rejects.toThrow();
  });

  it("allows the same subject from a different issuer", async () => {
    await seedUser(db, { issuer: "https://idp-a.example.test", subject: "same" });

    await expect(
      seedUser(db, { issuer: "https://idp-b.example.test", subject: "same" })
    ).resolves.toBeDefined();
  });

  it("rejects a task whose owner does not exist", async () => {
    await expect(
      seedTasks(db, [
        { title: "Orphan", ownerId: "00000000-0000-4000-8000-0000000000ff" },
      ])
    ).rejects.toThrow();
  });

  it("deletes a user's sessions together with the user", async () => {
    const user = await seedUser(db);
    const now = Date.now();
    await db.insert(sessions).values({
      id: "a".repeat(64),
      userId: user.id,
      expiresAt: new Date(now + 60_000),
      absoluteExpiresAt: new Date(now + 600_000),
    });

    await db.delete(users).where(eq(users.id, user.id));

    expect(await db.select().from(sessions)).toHaveLength(0);
  });

  it("prevents deleting a user who still owns tasks", async () => {
    const user = await seedUser(db);
    await seedTasks(db, [{ title: "Owned", ownerId: user.id }]);

    await expect(
      db.delete(users).where(eq(users.id, user.id))
    ).rejects.toThrow();
    expect(await db.select().from(tasks)).toHaveLength(1);
  });
});
