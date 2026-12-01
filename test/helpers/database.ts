import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/lib/db/schema";
import { ne } from "drizzle-orm";
import {
  LEGACY_USER_ID,
  sessions,
  tasks,
  users,
  type NewTask,
  type NewUser,
} from "@/lib/db/schema";

/**
 * Create an in-memory PostgreSQL (PGlite) database with all Drizzle
 * migrations from `drizzle/` applied.
 *
 * Use it from a test file by replacing `@/lib/db`:
 *
 *   vi.mock("@/lib/db", async () => {
 *     const { createTestDb } = await import("@/test/helpers/database");
 *     return { db: await createTestDb() };
 *   });
 */
export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db;
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

/**
 * Remove all rows so each test starts from an empty database. The legacy
 * owner created by the migrations is kept.
 */
export async function resetDb(db: TestDb) {
  await db.delete(sessions);
  await db.delete(tasks);
  await db.delete(users).where(ne(users.id, LEGACY_USER_ID));
}

/**
 * Insert tasks and return the inserted rows. `ownerId` defaults to the legacy
 * owner, so tests that do not care about ownership can omit it.
 */
export async function seedTasks(
  db: TestDb,
  rows: (Omit<NewTask, "ownerId"> & { ownerId?: string })[]
) {
  return db
    .insert(tasks)
    .values(rows.map((row) => ({ ownerId: LEGACY_USER_ID, ...row })))
    .returning();
}

let userSequence = 0;

/**
 * Insert a user and return the inserted row. `issuer` and `subject` default to
 * unique test values.
 */
export async function seedUser(db: TestDb, user: Partial<NewUser> = {}) {
  userSequence += 1;
  const [row] = await db
    .insert(users)
    .values({
      issuer: "https://idp.example.test",
      subject: `subject-${userSequence}`,
      username: `user-${userSequence}`,
      ...user,
    })
    .returning();
  return row;
}
