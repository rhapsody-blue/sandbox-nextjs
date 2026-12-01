import { describe, it, expect } from "vitest";
import {
  createTaskSchema,
  updateTaskSchema,
  taskIdSchema,
} from "@/lib/validations/task";

describe("taskIdSchema", () => {
  it("accepts valid UUID", () => {
    const validUuid = "123e4567-e89b-12d3-a456-426614174000";
    const result = taskIdSchema.safeParse(validUuid);
    expect(result.success).toBe(true);
  });

  it("rejects invalid UUID", () => {
    const result = taskIdSchema.safeParse("not-a-uuid");
    expect(result.success).toBe(false);
  });

  it("rejects empty string", () => {
    const result = taskIdSchema.safeParse("");
    expect(result.success).toBe(false);
  });
});

describe("createTaskSchema", () => {
  it("accepts valid task with all fields", () => {
    const validTask = {
      title: "Test Task",
      description: "Test description",
      status: "TODO" as const,
      priority: "HIGH" as const,
      dueDate: "2024-12-31",
    };
    const result = createTaskSchema.safeParse(validTask);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Test Task");
      expect(result.data.status).toBe("TODO");
      expect(result.data.priority).toBe("HIGH");
    }
  });

  it("accepts valid task with minimal required fields", () => {
    const minimalTask = {
      title: "Minimal Task",
    };
    const result = createTaskSchema.safeParse(minimalTask);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("TODO"); // default
      expect(result.data.priority).toBe("MEDIUM"); // default
    }
  });

  it("trims whitespace from title", () => {
    const task = {
      title: "  Trimmed Title  ",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Trimmed Title");
    }
  });

  it("rejects empty title", () => {
    const task = {
      title: "",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Title is required");
    }
  });

  it("rejects whitespace-only title", () => {
    const task = {
      title: "   ",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Title is required");
    }
  });

  it("rejects title longer than 200 characters", () => {
    const task = {
      title: "a".repeat(201),
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        "Title must be 200 characters or less"
      );
    }
  });

  it("accepts title with exactly 200 characters", () => {
    const task = {
      title: "a".repeat(200),
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(true);
  });

  it("rejects description longer than 2000 characters", () => {
    const task = {
      title: "Valid Title",
      description: "a".repeat(2001),
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        "Description must be 2000 characters or less"
      );
    }
  });

  it("accepts description with exactly 2000 characters", () => {
    const task = {
      title: "Valid Title",
      description: "a".repeat(2000),
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(true);
  });

  it("accepts empty description", () => {
    const task = {
      title: "Valid Title",
      description: "",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(true);
  });

  it("rejects invalid status", () => {
    const task = {
      title: "Valid Title",
      status: "INVALID_STATUS",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(false);
  });

  it("accepts all valid statuses", () => {
    const statuses = ["TODO", "IN_PROGRESS", "DONE"] as const;
    statuses.forEach((status) => {
      const task = {
        title: "Valid Title",
        status,
      };
      const result = createTaskSchema.safeParse(task);
      expect(result.success).toBe(true);
    });
  });

  it("rejects invalid priority", () => {
    const task = {
      title: "Valid Title",
      priority: "INVALID_PRIORITY",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(false);
  });

  it("accepts all valid priorities", () => {
    const priorities = ["LOW", "MEDIUM", "HIGH"] as const;
    priorities.forEach((priority) => {
      const task = {
        title: "Valid Title",
        priority,
      };
      const result = createTaskSchema.safeParse(task);
      expect(result.success).toBe(true);
    });
  });

  it("accepts valid date format", () => {
    const task = {
      title: "Valid Title",
      dueDate: "2024-12-31",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(true);
  });

  it("accepts empty dueDate", () => {
    const task = {
      title: "Valid Title",
      dueDate: "",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(true);
  });

  it("rejects invalid date format", () => {
    const task = {
      title: "Valid Title",
      dueDate: "not-a-date",
    };
    const result = createTaskSchema.safeParse(task);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Invalid date format");
    }
  });
});

describe("updateTaskSchema", () => {
  it("accepts valid update with all fields", () => {
    const update = {
      title: "Updated Title",
      description: "Updated description",
      status: "IN_PROGRESS" as const,
      priority: "LOW" as const,
      dueDate: "2024-12-31",
    };
    const result = updateTaskSchema.safeParse(update);
    expect(result.success).toBe(true);
  });

  it("accepts partial update with only title", () => {
    const update = {
      title: "Updated Title",
      status: "TODO" as const,
    };
    const result = updateTaskSchema.safeParse(update);
    expect(result.success).toBe(true);
  });

  it("requires status field", () => {
    const update = {
      title: "Updated Title",
    };
    const result = updateTaskSchema.safeParse(update);
    expect(result.success).toBe(false);
  });

  it("trims whitespace from title", () => {
    const update = {
      title: "  Trimmed Title  ",
      status: "TODO" as const,
    };
    const result = updateTaskSchema.safeParse(update);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Trimmed Title");
    }
  });

  it("validates title length", () => {
    const update = {
      title: "a".repeat(201),
      status: "TODO" as const,
    };
    const result = updateTaskSchema.safeParse(update);
    expect(result.success).toBe(false);
  });

  it("validates description length", () => {
    const update = {
      title: "Valid Title",
      description: "a".repeat(2001),
      status: "TODO" as const,
    };
    const result = updateTaskSchema.safeParse(update);
    expect(result.success).toBe(false);
  });
});
