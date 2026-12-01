import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { tasks } from "@/lib/db/schema";
import { taskScope } from "@/lib/auth/authorization";
import { requireUser } from "@/lib/auth/dal";
import { taskIdSchema } from "@/lib/validations/task";

/**
 * Read queries for Server Components. They resolve the signed-in user
 * themselves (redirecting to the login page without a session), so a caller
 * can never ask for another user's data.
 *
 * Failures are rethrown and logged once by `onRequestError` in
 * `instrumentation.ts`.
 */

/** Tasks visible to the signed-in user, newest first. */
export async function getTasks() {
  const user = await requireUser();

  try {
    return await db
      .select()
      .from(tasks)
      .where(taskScope(user))
      .orderBy(desc(tasks.createdAt));
  } catch (error) {
    throw new Error("Failed to fetch tasks", { cause: error });
  }
}

/**
 * A single task visible to the signed-in user. Returns null when the ID is
 * invalid, the task does not exist, or the user may not read it, so other
 * users' task IDs are not disclosed (the page renders "Task not found.").
 */
export async function getTaskById(id: string) {
  const user = await requireUser();

  if (!taskIdSchema.safeParse(id).success) {
    return null;
  }

  try {
    const [task] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), taskScope(user)));
    return task ?? null;
  } catch (error) {
    throw new Error("Failed to fetch task", { cause: error });
  }
}
