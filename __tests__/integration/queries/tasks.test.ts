// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { db } from "@/lib/db";
import type { User } from "@/lib/db/schema";
import { getTaskById, getTasks } from "@/lib/queries/tasks";
import { resetDb, seedTasks, seedUser, type TestDb } from "@/test/helpers/database";

const { mockRequireUser } = vi.hoisted(() => ({
  mockRequireUser: vi.fn<() => Promise<User>>(),
}));

vi.mock("@/lib/auth/dal", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/db", async () => {
  const { createTestDb } = await import("@/test/helpers/database");
  return { db: await createTestDb() };
});

const testDb = db as unknown as TestDb;
let alice: User;
let bob: User;

describe("task queries", () => {
  beforeEach(async () => {
    await resetDb(testDb);
    alice = await seedUser(testDb, { username: "alice" });
    bob = await seedUser(testDb, { username: "bob" });
    mockRequireUser.mockResolvedValue(alice);
  });

  describe("getTasks", () => {
    it("returns an empty array when there are no tasks", async () => {
      expect(await getTasks()).toEqual([]);
    });

    it("returns the user's tasks ordered by createdAt descending", async () => {
      await seedTasks(testDb, [
        { title: "Oldest", ownerId: alice.id, createdAt: new Date("2024-01-01T00:00:00Z") },
        { title: "Newest", ownerId: alice.id, createdAt: new Date("2024-03-01T00:00:00Z") },
        { title: "Middle", ownerId: alice.id, createdAt: new Date("2024-02-01T00:00:00Z") },
      ]);

      const result = await getTasks();

      expect(result.map((t) => t.title)).toEqual(["Newest", "Middle", "Oldest"]);
    });

    it("applies column defaults for status and priority", async () => {
      await seedTasks(testDb, [{ title: "Defaults", ownerId: alice.id }]);

      const [task] = await getTasks();

      expect(task.status).toBe("TODO");
      expect(task.priority).toBe("MEDIUM");
      expect(task.id).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("hides other users' tasks and legacy tasks from regular users", async () => {
      await seedTasks(testDb, [
        { title: "Alice's", ownerId: alice.id },
        { title: "Bob's", ownerId: bob.id },
        { title: "Legacy" },
      ]);

      expect((await getTasks()).map((t) => t.title)).toEqual(["Alice's"]);

      mockRequireUser.mockResolvedValue(bob);
      expect((await getTasks()).map((t) => t.title)).toEqual(["Bob's"]);
    });

    it("shows every task, including legacy tasks, to admins", async () => {
      const admin = await seedUser(testDb, { role: "admin" });
      mockRequireUser.mockResolvedValue(admin);
      await seedTasks(testDb, [
        { title: "Alice's", ownerId: alice.id },
        { title: "Bob's", ownerId: bob.id },
        { title: "Legacy" },
      ]);

      expect((await getTasks()).map((t) => t.title).sort()).toEqual([
        "Alice's",
        "Bob's",
        "Legacy",
      ]);
    });

    it("requires a signed-in user", async () => {
      mockRequireUser.mockRejectedValue(new Error("REDIRECT:/login"));

      await expect(getTasks()).rejects.toThrow("REDIRECT:/login");
    });
  });

  describe("getTaskById", () => {
    it("returns the user's task", async () => {
      const [seeded] = await seedTasks(testDb, [
        { title: "Find me", description: "Details", ownerId: alice.id },
      ]);

      const task = await getTaskById(seeded.id);

      expect(task).toMatchObject({ id: seeded.id, title: "Find me", description: "Details" });
    });

    it("returns null for another user's task", async () => {
      const [bobsTask] = await seedTasks(testDb, [{ title: "Bob's", ownerId: bob.id }]);

      expect(await getTaskById(bobsTask.id)).toBeNull();
    });

    it("returns another user's task to an admin", async () => {
      const [bobsTask] = await seedTasks(testDb, [{ title: "Bob's", ownerId: bob.id }]);
      mockRequireUser.mockResolvedValue(await seedUser(testDb, { role: "admin" }));

      expect(await getTaskById(bobsTask.id)).toMatchObject({ title: "Bob's" });
    });

    it("returns null when the task does not exist", async () => {
      expect(
        await getTaskById("00000000-0000-4000-8000-000000000099")
      ).toBeNull();
    });

    it("returns null for an invalid UUID without querying", async () => {
      expect(await getTaskById("not-a-uuid")).toBeNull();
    });
  });
});
