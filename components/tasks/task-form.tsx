"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import type { Task } from "@/lib/db/schema";
import { TASK_STATUSES } from "@/lib/db/schema";
import { type FormState, TASK_STATUS_LABELS } from "@/lib/constants/task";

export type { FormState };

interface TaskFormProps {
  task?: Task;
  action: (
    prevState: FormState,
    formData: FormData
  ) => Promise<FormState>;
  submitLabel: string;
}

export function TaskForm({ task, action, submitLabel }: TaskFormProps) {
  const [state, formAction, isPending] = useActionState(action, {
    success: false,
  });

  return (
    <form action={formAction} className="space-y-6">
      {state.errors?._form && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>
            {Array.isArray(state.errors._form)
              ? state.errors._form.join(", ")
              : state.errors._form}
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          name="title"
          defaultValue={task?.title}
          placeholder="Enter task title"
          aria-invalid={!!state.errors?.title}
          required
        />
        {state.errors?.title && (
          <p className="text-sm text-destructive">
            {Array.isArray(state.errors.title)
              ? state.errors.title.join(", ")
              : state.errors.title}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          defaultValue={task?.description || ""}
          placeholder="Enter task description (optional)"
          aria-invalid={!!state.errors?.description}
        />
        {state.errors?.description && (
          <p className="text-sm text-destructive">
            {Array.isArray(state.errors.description)
              ? state.errors.description.join(", ")
              : state.errors.description}
          </p>
        )}
      </div>

      {task && (
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select name="status" defaultValue={task.status}>
            <SelectTrigger id="status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TASK_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {TASK_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {state.errors?.status && (
            <p className="text-sm text-destructive">
              {Array.isArray(state.errors.status)
                ? state.errors.status.join(", ")
                : state.errors.status}
            </p>
          )}
        </div>
      )}

      <div className="flex gap-4">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
