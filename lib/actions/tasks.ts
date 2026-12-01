"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { taskScope } from "@/lib/auth/authorization";
import { requireUser } from "@/lib/auth/dal";
import { tasks, type NewTask } from "@/lib/db/schema";
import {
  createTaskSchema,
  taskIdSchema,
  updateTaskSchema,
} from "@/lib/validations/task";
import type { FormState } from "@/lib/constants/task";
import { errorFields, logger } from "@/lib/logger";

/**
 * Create a new task.
 * Server Action for form submission.
 */
export async function createTask(
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const user = await requireUser();

  const rawData = {
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    status: formData.get("status") || "TODO",
    priority: formData.get("priority") || "MEDIUM",
    dueDate: formData.get("dueDate") || undefined,
  };

  const result = createTaskSchema.safeParse(rawData);

  if (!result.success) {
    return {
      success: false,
      errors: z.flattenError(result.error).fieldErrors,
    };
  }

  let createdTaskId: string;

  try {
    const [newTask] = await db
      .insert(tasks)
      .values({
        ownerId: user.id,
        title: result.data.title,
        description: result.data.description || null,
        status: result.data.status,
        priority: result.data.priority,
        dueDate: result.data.dueDate ? new Date(result.data.dueDate) : null,
      })
      .returning({ id: tasks.id });

    createdTaskId = newTask.id;
    revalidatePath("/");
  } catch (error) {
    logger.error(
      { action: "createTask", ...errorFields(error) },
      "Failed to create task"
    );
    return {
      success: false,
      errors: {
        _form: ["Failed to create task. Please try again."],
      },
    };
  }

  redirect(`/tasks/${createdTaskId}`);
}

/**
 * Update an existing task.
 * Server Action for form submission.
 */
export async function updateTask(
  id: string,
  _prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const user = await requireUser();

  if (!taskIdSchema.safeParse(id).success) {
    return {
      success: false,
      errors: {
        _form: ["Task not found."],
      },
    };
  }

  const hasPriority = formData.has("priority");
  const hasDueDate = formData.has("dueDate");

  const rawData = {
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    status: formData.get("status"),
    priority: hasPriority ? formData.get("priority") : undefined,
    dueDate: hasDueDate ? formData.get("dueDate") || undefined : undefined,
  };

  const result = updateTaskSchema.safeParse(rawData);

  if (!result.success) {
    return {
      success: false,
      errors: z.flattenError(result.error).fieldErrors,
    };
  }

  try {
    const updatePayload: Partial<NewTask> = {
      title: result.data.title,
      description: result.data.description || null,
      status: result.data.status,
    };

    if (hasPriority && result.data.priority !== undefined) {
      updatePayload.priority = result.data.priority;
    }

    if (hasDueDate) {
      updatePayload.dueDate = result.data.dueDate
        ? new Date(result.data.dueDate)
        : null;
    }

    const [updatedTask] = await db
      .update(tasks)
      .set(updatePayload)
      // Tasks the user may not change behave like missing tasks, so other
      // users' task IDs are not disclosed.
      .where(and(eq(tasks.id, id), taskScope(user)))
      .returning({ id: tasks.id });

    if (!updatedTask) {
      return {
        success: false,
        errors: {
          _form: ["Task not found."],
        },
      };
    }

    revalidatePath("/");
    revalidatePath(`/tasks/${id}`);
    revalidatePath(`/tasks/${id}/edit`);
  } catch (error) {
    logger.error(
      { action: "updateTask", taskId: id, ...errorFields(error) },
      "Failed to update task"
    );
    return {
      success: false,
      errors: {
        _form: ["Failed to update task. Please try again."],
      },
    };
  }

  redirect(`/tasks/${id}`);
}

/**
 * Delete a task.
 * Server Action for delete button.
 */
export async function deleteTask(id: string): Promise<FormState> {
  const user = await requireUser();

  if (!taskIdSchema.safeParse(id).success) {
    return {
      success: false,
      errors: {
        _form: ["Task not found."],
      },
    };
  }

  try {
    const [deletedTask] = await db
      .delete(tasks)
      // Tasks the user may not change behave like missing tasks, so other
      // users' task IDs are not disclosed.
      .where(and(eq(tasks.id, id), taskScope(user)))
      .returning({ id: tasks.id });

    if (!deletedTask) {
      return {
        success: false,
        errors: {
          _form: ["Task not found."],
        },
      };
    }

    revalidatePath("/");
    revalidatePath(`/tasks/${id}`);
  } catch (error) {
    logger.error(
      { action: "deleteTask", taskId: id, ...errorFields(error) },
      "Failed to delete task"
    );
    return {
      success: false,
      errors: {
        _form: ["Failed to delete task. Please try again."],
      },
    };
  }

  redirect("/");
}
