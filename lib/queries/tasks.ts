import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { tasks } from "@/lib/db/schema";
import { taskIdSchema } from "@/lib/validations/task";

/**
 * Get all tasks from the database.
 * This function is meant to be called from Server Components.
 */
export async function getTasks() {
  try {
    const allTasks = await db.query.tasks.findMany({
      orderBy: (tasks, { desc }) => [desc(tasks.createdAt)],
    });
    return allTasks;
  } catch (error) {
    console.error("Failed to fetch tasks:", error);
    throw new Error("Failed to fetch tasks", { cause: error });
  }
}

/**
 * Get a single task by ID.
 * This function is meant to be called from Server Components.
 * Returns null if the ID is invalid or the task is not found.
 */
export async function getTaskById(id: string) {
  if (!taskIdSchema.safeParse(id).success) {
    return null;
  }

  try {
    const task = await db.query.tasks.findFirst({
      where: eq(tasks.id, id),
    });
    return task ?? null;
  } catch (error) {
    console.error(`Failed to fetch task with id ${id}:`, error);
    throw new Error("Failed to fetch task", { cause: error });
  }
}
