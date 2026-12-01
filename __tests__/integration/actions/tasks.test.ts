// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { tasks, type User } from "@/lib/db/schema";
import { createTask, deleteTask, updateTask } from "@/lib/actions/tasks";
import { logger } from "@/lib/logger";
import { resetDb, seedTasks, seedUser, type TestDb } from "@/test/helpers/database";

const { mockRedirect, mockRevalidatePath, mockRequireUser } = vi.hoisted(() => ({
  // Next.js' redirect() throws to stop execution; mimic that.
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  mockRevalidatePath: vi.fn(),
  mockRequireUser: vi.fn<() => Promise<User>>(),
}));

vi.mock("next/navigation", () => ({ redirect: mockRedirect }));
vi.mock("next/cache", () => ({ revalidatePath: mockRevalidatePath }));
vi.mock("@/lib/auth/dal", () => ({ requireUser: mockRequireUser }));
vi.mock("@/lib/db", async () => {
  const { createTestDb } = await import("@/test/helpers/database");
  return { db: await createTestDb() };
});

const testDb = db as unknown as TestDb;
const initialState = { success: false };
const MISSING_ID = "00000000-0000-4000-8000-000000000099";

function expectFailureLogged(fields: Record<string, unknown>) {
  const errorSpy = vi.mocked(logger.error);
  expect(errorSpy).toHaveBeenCalledTimes(1);
  expect(errorSpy).toHaveBeenCalledWith(
    expect.objectContaining({ ...fields, errorType: "Error" }),
    expect.any(String)
  );
  // The raw error message must not be logged.
  expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("connection lost");
}

/** Seed tasks owned by the signed-in test user. */
function seedOwnTasks(rows: Parameters<typeof seedTasks>[1]) {
  return seedTasks(
    testDb,
    rows.map((row) => ({ ownerId: currentUser.id, ...row }))
  );
}

function formData(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

async function findTask(id: string) {
  return testDb.query.tasks.findFirst({ where: eq(tasks.id, id) });
}

let currentUser: User;

describe("task Server Actions", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    vi.spyOn(logger, "error");
    await resetDb(testDb);
    currentUser = await seedUser(testDb);
    mockRequireUser.mockResolvedValue(currentUser);
  });

  describe("authentication", () => {
    // requireUser() redirects to /login when there is no valid session.
    beforeEach(() => {
      mockRequireUser.mockImplementation(() => {
        throw new Error("REDIRECT:/login");
      });
    });

    it("createTask redirects to login without inserting", async () => {
      await expect(
        createTask(initialState, formData({ title: "Task" }))
      ).rejects.toThrow("REDIRECT:/login");
      expect(await testDb.query.tasks.findMany()).toHaveLength(0);
    });

    it("updateTask redirects to login without updating", async () => {
      const [seeded] = await seedOwnTasks([{ title: "Unchanged" }]);

      await expect(
        updateTask(seeded.id, initialState, formData({ title: "Changed", status: "DONE" }))
      ).rejects.toThrow("REDIRECT:/login");
      expect((await findTask(seeded.id))!.title).toBe("Unchanged");
    });

    it("deleteTask redirects to login without deleting", async () => {
      const [seeded] = await seedOwnTasks([{ title: "Keep" }]);

      await expect(deleteTask(seeded.id)).rejects.toThrow("REDIRECT:/login");
      expect(await findTask(seeded.id)).toBeDefined();
    });
  });

  describe("createTask", () => {
    it("inserts the task, revalidates and redirects to its detail page", async () => {
      await expect(
        createTask(
          initialState,
          formData({
            title: "  New task  ",
            description: "Details",
            priority: "HIGH",
            dueDate: "2025-06-30",
          })
        )
      ).rejects.toThrow(/^REDIRECT:\/tasks\//);

      const [task] = await testDb.query.tasks.findMany();
      expect(task).toMatchObject({
        title: "New task",
        description: "Details",
        status: "TODO",
        priority: "HIGH",
      });
      expect(task.dueDate).toBeInstanceOf(Date);
      expect(task.ownerId).toBe(currentUser.id);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/");
      expect(mockRedirect).toHaveBeenCalledWith(`/tasks/${task.id}`);
    });

    it("stores an empty description as null", async () => {
      await expect(
        createTask(initialState, formData({ title: "No description", description: "" }))
      ).rejects.toThrow(/^REDIRECT:/);

      const [task] = await testDb.query.tasks.findMany();
      expect(task.description).toBeNull();
      expect(task.dueDate).toBeNull();
    });

    it("returns field errors for invalid input without inserting", async () => {
      const result = await createTask(initialState, formData({ title: "   " }));

      expect(result.success).toBe(false);
      expect(result.errors?.title).toBeDefined();
      expect(await testDb.query.tasks.findMany()).toHaveLength(0);
      expect(mockRedirect).not.toHaveBeenCalled();
    });

    it("returns a form error when the insert fails", async () => {
      vi.spyOn(testDb, "insert").mockImplementationOnce(() => {
        throw new Error("connection lost");
      });

      const result = await createTask(initialState, formData({ title: "Task" }));

      expect(result).toEqual({
        success: false,
        errors: { _form: ["Failed to create task. Please try again."] },
      });
      expectFailureLogged({ action: "createTask" });
      expect(mockRevalidatePath).not.toHaveBeenCalled();
      expect(mockRedirect).not.toHaveBeenCalled();
    });
  });

  describe("updateTask", () => {
    it("updates the task, revalidates related paths and redirects", async () => {
      const [seeded] = await seedOwnTasks([
        { title: "Old title", priority: "LOW" },
      ]);

      await expect(
        updateTask(
          seeded.id,
          initialState,
          formData({ title: "New title", status: "DONE", priority: "HIGH" })
        )
      ).rejects.toThrow(`REDIRECT:/tasks/${seeded.id}`);

      const task = await findTask(seeded.id);
      expect(task).toMatchObject({ title: "New title", status: "DONE", priority: "HIGH" });
      expect(task!.updatedAt.getTime()).toBeGreaterThanOrEqual(
        seeded.updatedAt.getTime()
      );
      expect(mockRevalidatePath).toHaveBeenCalledWith("/");
      expect(mockRevalidatePath).toHaveBeenCalledWith(`/tasks/${seeded.id}`);
      expect(mockRevalidatePath).toHaveBeenCalledWith(`/tasks/${seeded.id}/edit`);
    });

    it("keeps priority and dueDate when those fields are not submitted", async () => {
      const dueDate = new Date("2025-01-15T00:00:00Z");
      const [seeded] = await seedOwnTasks([
        { title: "Keep fields", priority: "HIGH", dueDate },
      ]);

      await expect(
        updateTask(seeded.id, initialState, formData({ title: "Renamed", status: "IN_PROGRESS" }))
      ).rejects.toThrow(/^REDIRECT:/);

      const task = await findTask(seeded.id);
      expect(task).toMatchObject({ title: "Renamed", status: "IN_PROGRESS", priority: "HIGH" });
      expect(task!.dueDate).toEqual(dueDate);
    });

    it("clears dueDate when an empty dueDate is submitted", async () => {
      const [seeded] = await seedOwnTasks([
        { title: "Clear due date", dueDate: new Date("2025-01-15T00:00:00Z") },
      ]);

      await expect(
        updateTask(
          seeded.id,
          initialState,
          formData({ title: "Clear due date", status: "TODO", dueDate: "" })
        )
      ).rejects.toThrow(/^REDIRECT:/);

      expect((await findTask(seeded.id))!.dueDate).toBeNull();
    });

    it("returns field errors for invalid input without updating", async () => {
      const [seeded] = await seedOwnTasks([{ title: "Unchanged" }]);

      const result = await updateTask(
        seeded.id,
        initialState,
        formData({ title: "", status: "TODO" })
      );

      expect(result.success).toBe(false);
      expect(result.errors?.title).toBeDefined();
      expect((await findTask(seeded.id))!.title).toBe("Unchanged");
    });

    it("returns 'Task not found.' for an invalid UUID", async () => {
      const result = await updateTask(
        "not-a-uuid",
        initialState,
        formData({ title: "Title", status: "TODO" })
      );

      expect(result).toEqual({ success: false, errors: { _form: ["Task not found."] } });
    });

    it("returns 'Task not found.' when the task does not exist", async () => {
      const result = await updateTask(
        MISSING_ID,
        initialState,
        formData({ title: "Title", status: "TODO" })
      );

      expect(result).toEqual({ success: false, errors: { _form: ["Task not found."] } });
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("returns a form error when the update fails", async () => {
      const [seeded] = await seedOwnTasks([{ title: "Task" }]);
      vi.spyOn(testDb, "update").mockImplementationOnce(() => {
        throw new Error("connection lost");
      });

      const result = await updateTask(
        seeded.id,
        initialState,
        formData({ title: "Title", status: "TODO" })
      );

      expect(result).toEqual({
        success: false,
        errors: { _form: ["Failed to update task. Please try again."] },
      });
      expectFailureLogged({ action: "updateTask", taskId: seeded.id });
    });
  });

  describe("deleteTask", () => {
    it("deletes the task, revalidates and redirects home", async () => {
      const [seeded] = await seedOwnTasks([{ title: "Delete me" }]);

      await expect(deleteTask(seeded.id)).rejects.toThrow("REDIRECT:/");

      expect(await findTask(seeded.id)).toBeUndefined();
      expect(mockRevalidatePath).toHaveBeenCalledWith("/");
      expect(mockRevalidatePath).toHaveBeenCalledWith(`/tasks/${seeded.id}`);
      expect(mockRedirect).toHaveBeenCalledWith("/");
    });

    it("returns 'Task not found.' for an invalid UUID", async () => {
      expect(await deleteTask("not-a-uuid")).toEqual({
        success: false,
        errors: { _form: ["Task not found."] },
      });
    });

    it("returns 'Task not found.' when the task does not exist", async () => {
      expect(await deleteTask(MISSING_ID)).toEqual({
        success: false,
        errors: { _form: ["Task not found."] },
      });
      expect(mockRedirect).not.toHaveBeenCalled();
    });

    it("returns a form error when the delete fails", async () => {
      const [seeded] = await seedOwnTasks([{ title: "Task" }]);
      vi.spyOn(testDb, "delete").mockImplementationOnce(() => {
        throw new Error("connection lost");
      });

      expect(await deleteTask(seeded.id)).toEqual({
        success: false,
        errors: { _form: ["Failed to delete task. Please try again."] },
      });
      expect(await findTask(seeded.id)).toBeDefined();
      expectFailureLogged({ action: "deleteTask", taskId: seeded.id });
    });
  });

  describe("authorization", () => {
    it("treats another user's task as missing on update", async () => {
      const other = await seedUser(testDb);
      const [task] = await seedTasks(testDb, [{ title: "Not mine", ownerId: other.id }]);

      const result = await updateTask(
        task.id,
        initialState,
        formData({ title: "Hijacked", status: "DONE" })
      );

      expect(result).toEqual({ success: false, errors: { _form: ["Task not found."] } });
      expect((await findTask(task.id))!.title).toBe("Not mine");
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it("treats another user's task as missing on delete", async () => {
      const other = await seedUser(testDb);
      const [task] = await seedTasks(testDb, [{ title: "Not mine", ownerId: other.id }]);

      expect(await deleteTask(task.id)).toEqual({
        success: false,
        errors: { _form: ["Task not found."] },
      });
      expect(await findTask(task.id)).toBeDefined();
    });

    it("does not let regular users change legacy tasks", async () => {
      const [legacy] = await seedTasks(testDb, [{ title: "Legacy" }]);

      expect(await deleteTask(legacy.id)).toEqual({
        success: false,
        errors: { _form: ["Task not found."] },
      });
    });

    it("lets an admin update and delete any task", async () => {
      const admin = await seedUser(testDb, { role: "admin" });
      mockRequireUser.mockResolvedValue(admin);
      const other = await seedUser(testDb);
      const [first, second] = await seedTasks(testDb, [
        { title: "Someone else's", ownerId: other.id },
        { title: "Legacy" },
      ]);

      await expect(
        updateTask(first.id, initialState, formData({ title: "Edited by admin", status: "DONE" }))
      ).rejects.toThrow(`REDIRECT:/tasks/${first.id}`);
      await expect(deleteTask(second.id)).rejects.toThrow("REDIRECT:/");

      expect(await findTask(first.id)).toMatchObject({
        title: "Edited by admin",
        // Editing never transfers ownership.
        ownerId: other.id,
      });
      expect(await findTask(second.id)).toBeUndefined();
    });
  });
});
