import type { Task } from "@/lib/db/schema";

/**
 * Create a task fixture with optional overrides
 */
export function createTaskFixture(overrides?: Partial<Task>): Task {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    ownerId: "00000000-0000-4000-8000-0000000000aa",
    title: "Test Task",
    description: "This is a test task description",
    status: "TODO",
    priority: "MEDIUM",
    dueDate: null,
    createdAt: new Date("2024-01-01T00:00:00.000Z"),
    updatedAt: new Date("2024-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

/**
 * Mock tasks for list testing
 */
export const mockTasks: Task[] = [
  createTaskFixture({
    id: "00000000-0000-4000-8000-000000000001",
    title: "First Task",
    description: "Description for first task",
    status: "TODO",
  }),
  createTaskFixture({
    id: "00000000-0000-4000-8000-000000000002",
    title: "Second Task",
    description: "Description for second task",
    status: "IN_PROGRESS",
  }),
  createTaskFixture({
    id: "00000000-0000-4000-8000-000000000003",
    title: "Third Task",
    description: "Description for third task",
    status: "DONE",
  }),
];
