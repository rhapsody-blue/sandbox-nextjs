import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/db/schema";

export const taskIdSchema = z.string().uuid();

const baseTaskFields = {
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title must be 200 characters or less"),
  description: z
    .string()
    .max(2000, "Description must be 2000 characters or less")
    .optional(),
  dueDate: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val || val === "") return true;
        const date = new Date(val);
        return !isNaN(date.getTime());
      },
      { message: "Invalid date format" }
    ),
};

/**
 * Validation schema for creating a new task.
 */
export const createTaskSchema = z.object({
  ...baseTaskFields,
  status: z.enum(TASK_STATUSES).default("TODO"),
  priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
});

/**
 * Validation schema for updating an existing task.
 */
export const updateTaskSchema = z.object({
  ...baseTaskFields,
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES).optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
