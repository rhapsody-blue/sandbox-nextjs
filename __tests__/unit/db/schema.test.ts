import { describe, it, expect } from "vitest";
import {
  tasks,
  TASK_STATUSES,
  TASK_PRIORITIES,
  USER_ROLES,
  LEGACY_USER_ID,
  users,
  sessions,
  type Task,
  type NewTask,
  type TaskStatus,
  type TaskPriority,
} from "@/lib/db/schema";

describe("Task Schema", () => {
  it("exports TASK_STATUSES constant", () => {
    expect(TASK_STATUSES).toEqual(["TODO", "IN_PROGRESS", "DONE"]);
  });

  it("exports TASK_PRIORITIES constant", () => {
    expect(TASK_PRIORITIES).toEqual(["LOW", "MEDIUM", "HIGH"]);
  });

  it("Task type includes all required fields", () => {
    const task: Task = {
      id: "123e4567-e89b-12d3-a456-426614174000",
      ownerId: "123e4567-e89b-12d3-a456-426614174001",
      title: "Test Task",
      description: null,
      status: "TODO",
      priority: "MEDIUM",
      dueDate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(task.id).toBeDefined();
    expect(task.title).toBeDefined();
    expect(task.status).toBeDefined();
    expect(task.priority).toBeDefined();
    expect(task.createdAt).toBeDefined();
    expect(task.updatedAt).toBeDefined();
  });

  it("NewTask type allows optional id", () => {
    const newTask: NewTask = {
      ownerId: "123e4567-e89b-12d3-a456-426614174001",
      title: "New Task",
      description: "Task description",
      status: "TODO",
      priority: "HIGH",
      dueDate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(newTask.title).toBeDefined();
  });

  it("TaskStatus type accepts valid statuses", () => {
    const todoStatus: TaskStatus = "TODO";
    const inProgressStatus: TaskStatus = "IN_PROGRESS";
    const doneStatus: TaskStatus = "DONE";

    expect(todoStatus).toBe("TODO");
    expect(inProgressStatus).toBe("IN_PROGRESS");
    expect(doneStatus).toBe("DONE");
  });

  it("TaskPriority type accepts valid priorities", () => {
    const lowPriority: TaskPriority = "LOW";
    const mediumPriority: TaskPriority = "MEDIUM";
    const highPriority: TaskPriority = "HIGH";

    expect(lowPriority).toBe("LOW");
    expect(mediumPriority).toBe("MEDIUM");
    expect(highPriority).toBe("HIGH");
  });

  it("tasks table has correct structure", () => {
    expect(tasks).toBeDefined();
    expect(tasks.id).toBeDefined();
    expect(tasks.title).toBeDefined();
    expect(tasks.description).toBeDefined();
    expect(tasks.status).toBeDefined();
    expect(tasks.priority).toBeDefined();
    expect(tasks.dueDate).toBeDefined();
    expect(tasks.createdAt).toBeDefined();
    expect(tasks.updatedAt).toBeDefined();
    expect(tasks.ownerId).toBeDefined();
  });
});

describe("User and session schema", () => {
  it("exports USER_ROLES constant", () => {
    expect(USER_ROLES).toEqual(["user", "admin"]);
  });

  it("uses the nil UUID for the legacy owner", () => {
    expect(LEGACY_USER_ID).toBe("00000000-0000-0000-0000-000000000000");
  });

  it("users and sessions tables have the expected columns", () => {
    expect(users.issuer).toBeDefined();
    expect(users.subject).toBeDefined();
    expect(users.role).toBeDefined();
    expect(sessions.userId).toBeDefined();
    expect(sessions.expiresAt).toBeDefined();
    expect(sessions.absoluteExpiresAt).toBeDefined();
  });
});
