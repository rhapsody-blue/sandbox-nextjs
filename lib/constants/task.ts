import type { TaskPriority, TaskStatus } from "@/lib/db/schema";

export type FormState = {
  success: boolean;
  errors?: Record<string, string | string[]>;
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export const TASK_STATUS_COLORS: Record<TaskStatus, string> = {
  TODO: "bg-secondary text-secondary-foreground",
  IN_PROGRESS: "bg-orange-50 text-orange-700",
  DONE: "bg-emerald-50 text-emerald-700",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};
