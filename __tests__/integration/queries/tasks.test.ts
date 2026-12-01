// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { getTaskById, getTasks } from "@/lib/queries/tasks";
import { resetDb, seedTasks, type TestDb } from "@/test/helpers/database";

vi.mock("@/lib/db", async () => {
  const { createTestDb } = await import("@/test/helpers/database");
  return { db: await createTestDb() };
});

const testDb = db as unknown as TestDb;

describe("task queries", () => {
  beforeEach(async () => {
    await resetDb(testDb);
  });

  describe("getTasks", () => {
    it("returns an empty array when there are no tasks", async () => {
      expect(await getTasks()).toEqual([]);
    });

    it("returns all tasks ordered by createdAt descending", async () => {
      await seedTasks(testDb, [
        { title: "Oldest", createdAt: new Date("2024-01-01T00:00:00Z") },
        { title: "Newest", createdAt: new Date("2024-03-01T00:00:00Z") },
        { title: "Middle", createdAt: new Date("2024-02-01T00:00:00Z") },
      ]);

      const result = await getTasks();

      expect(result.map((t) => t.title)).toEqual(["Newest", "Middle", "Oldest"]);
    });

    it("applies column defaults for status and priority", async () => {
      await seedTasks(testDb, [{ title: "Defaults" }]);

      const [task] = await getTasks();

      expect(task.status).toBe("TODO");
      expect(task.priority).toBe("MEDIUM");
      expect(task.id).toMatch(/^[0-9a-f-]{36}$/);
    });
  });

  describe("getTaskById", () => {
    it("returns the task when found", async () => {
      const [seeded] = await seedTasks(testDb, [
        { title: "Find me", description: "Details" },
      ]);

      const task = await getTaskById(seeded.id);

      expect(task).toMatchObject({ id: seeded.id, title: "Find me", description: "Details" });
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
