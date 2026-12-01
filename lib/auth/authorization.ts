import { eq, type SQL } from "drizzle-orm";
import { tasks, type Task, type User } from "@/lib/db/schema";

/**
 * Task authorization policy (replaces the reference app's Casbin model):
 *
 * - `user`: may create tasks and list/read/update/delete the tasks they own.
 * - `admin`: may do everything with every task, including legacy tasks.
 *
 * Roles live in the application database (`users.role`) and are never taken
 * from the identity provider. `can()` decides single actions; `taskScope()` is
 * the same rule as a SQL condition, so lists and writes are filtered in the
 * database instead of per row.
 */

export type TaskAction = "create" | "list" | "read" | "update" | "delete";

export type Principal = Pick<User, "id" | "role">;

export function isAdmin(user: Principal) {
  return user.role === "admin";
}

export function can(
  user: Principal,
  action: TaskAction,
  task?: Pick<Task, "ownerId">
): boolean {
  if (isAdmin(user)) {
    return true;
  }
  if (action === "create" || action === "list") {
    // Creating always assigns the user as owner; listing is scoped by
    // taskScope().
    return true;
  }
  return task !== undefined && task.ownerId === user.id;
}

/**
 * SQL condition selecting the tasks `user` may read, update and delete, or
 * `undefined` when no restriction applies (admins).
 */
export function taskScope(user: Principal): SQL | undefined {
  return isAdmin(user) ? undefined : eq(tasks.ownerId, user.id);
}
