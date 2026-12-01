import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/lib/db/schema";
import { tasks, type NewTask } from "@/lib/db/schema";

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

/** Remove all rows so each test starts from an empty database. */
export async function resetDb(db: TestDb) {
  await db.delete(tasks);
}

/** Insert tasks and return the inserted rows. */
export async function seedTasks(db: TestDb, rows: NewTask[]) {
  return db.insert(tasks).values(rows).returning();
}
