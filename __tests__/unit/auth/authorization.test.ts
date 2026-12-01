import { describe, it, expect } from "vitest";
import { can, isAdmin, taskScope, type TaskAction } from "@/lib/auth/authorization";

const user = { id: "user-1", role: "user" as const };
const admin = { id: "admin-1", role: "admin" as const };
const own = { ownerId: "user-1" };
const others = { ownerId: "user-2" };
const ownerActions: TaskAction[] = ["read", "update", "delete"];

describe("task authorization policy", () => {
  it("lets users create tasks and list their own", () => {
    expect(can(user, "create")).toBe(true);
    expect(can(user, "list")).toBe(true);
  });

  it.each(ownerActions)("lets users %s their own tasks", (action) => {
    expect(can(user, action, own)).toBe(true);
  });

  it.each(ownerActions)("denies users to %s other users' tasks", (action) => {
    expect(can(user, action, others)).toBe(false);
  });

  it.each(ownerActions)("denies %s without a task", (action) => {
    expect(can(user, action)).toBe(false);
  });

  it.each([...ownerActions, "create", "list"] as TaskAction[])(
    "lets admins %s any task",
    (action) => {
      expect(can(admin, action, others)).toBe(true);
    }
  );

  it("scopes queries to the owner for users and not at all for admins", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(user)).toBe(false);
    expect(taskScope(admin)).toBeUndefined();
    expect(taskScope(user)).toBeDefined();
  });
});
