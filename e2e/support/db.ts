import postgres from "postgres";
import {
  LEGACY_USER_ID,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/db/schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL environment variable is not set");
}

// Safety net: E2E specs truncate tables, so refuse to touch a non-test DB.
if (!new URL(databaseUrl).pathname.endsWith("_test")) {
  throw new Error(
    `E2E tests must run against a test database (name ending in "_test"), got: ${new URL(databaseUrl).pathname}`
  );
}

// Close idle connections quickly so the worker process can exit.
export const sql = postgres(databaseUrl, { max: 1, idle_timeout: 1 });

interface SeedTask {
  /** Defaults to the user most recently signed in with `signIn()`. */
  ownerId?: string;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  createdAt?: Date;
}

/**
 * Remove all tasks, sessions and users (except the legacy owner created by the
 * migrations) so each test starts from a known state.
 */
let defaultOwnerId: string = LEGACY_USER_ID;

/** Called by `signIn()`; seeded tasks belong to this user by default. */
export function setDefaultTaskOwner(userId: string) {
  defaultOwnerId = userId;
}

export async function resetDatabase() {
  defaultOwnerId = LEGACY_USER_ID;
  await sql`TRUNCATE TABLE tasks, sessions`;
  await sql`DELETE FROM users WHERE id <> ${LEGACY_USER_ID}`;
}

/**
 * Insert a task directly into the database and return its id. The owner
 * defaults to the most recently signed-in user, so tasks seeded after
 * `signIn()` are visible to that user.
 */
export async function seedTask(task: SeedTask): Promise<string> {
  const createdAt = task.createdAt ?? new Date();
  const [row] = await sql<{ id: string }[]>`
    INSERT INTO tasks (owner_id, title, description, status, priority, created_at, updated_at)
    VALUES (
      ${task.ownerId ?? defaultOwnerId},
      ${task.title},
      ${task.description ?? null},
      ${task.status ?? "TODO"},
      ${task.priority ?? "MEDIUM"},
      ${createdAt},
      ${createdAt}
    )
    RETURNING id
  `;
  return row.id;
}

/** Delete a task behind the app's back (simulates a concurrent change). */
export async function deleteTaskDirectly(id: string) {
  await sql`DELETE FROM tasks WHERE id = ${id}`;
}

export async function countTasks(): Promise<number> {
  const [row] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM tasks
  `;
  return row.count;
}
