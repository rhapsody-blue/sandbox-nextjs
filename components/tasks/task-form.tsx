"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Check, CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { type FormState, TASK_STATUS_LABELS } from "@/lib/constants/task";
import { type Task, TASK_STATUSES } from "@/lib/db/schema";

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
    <form action={formAction} className="grid gap-5">
      {state.errors?._form && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>
            {Array.isArray(state.errors._form)
              ? state.errors._form.join(", ")
              : state.errors._form}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-2 text-xs font-semibold text-foreground/80">
        <label htmlFor="task-title">
          Task name <span className="text-rose-600">*</span>
        </label>
        <Input
          id="task-title"
          name="title"
          maxLength={200}
          defaultValue={task?.title}
          placeholder="e.g. Prepare project proposal"
          aria-invalid={!!state.errors?.title}
          required
        />
        {state.errors?.title && (
          <p className="text-xs font-normal text-destructive">
            {Array.isArray(state.errors.title)
              ? state.errors.title.join(", ")
              : state.errors.title}
          </p>
        )}
      </div>

      <div className="grid gap-2 text-xs font-semibold text-foreground/80">
        <label htmlFor="task-description">
          Description{" "}
          <span className="ml-1 text-[11px] font-normal text-muted-foreground">
            Optional
          </span>
        </label>
        <Textarea
          id="task-description"
          name="description"
          className="min-h-28 resize-y text-sm"
          defaultValue={task?.description || ""}
          placeholder="Add a few details to help you get started..."
          rows={5}
          aria-invalid={!!state.errors?.description}
        />
        {state.errors?.description && (
          <p className="text-xs font-normal text-destructive">
            {Array.isArray(state.errors.description)
              ? state.errors.description.join(", ")
              : state.errors.description}
          </p>
        )}
      </div>

      {task && (
        <div className="grid gap-2 text-xs font-semibold text-foreground/80">
          <span>Status</span>
          <Select name="status" defaultValue={task.status}>
            <SelectTrigger aria-label="Status" className="w-full">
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
            <p className="text-xs font-normal text-destructive">
              {Array.isArray(state.errors.status)
                ? state.errors.status.join(", ")
                : state.errors.status}
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-4 border-t pt-4 text-[10px] text-muted-foreground max-sm:items-start max-sm:flex-col">
        <span>
          <span className="text-rose-600">*</span> Required field
        </span>
        <div className="flex items-center gap-2 self-end">
          <Button asChild variant="outline" className="h-9 text-xs">
            <Link href={task ? `/tasks/${task.id}` : "/"}>Cancel</Link>
          </Button>
          <Button className="h-9 gap-2 text-xs" type="submit" disabled={isPending}>
            <Check size={17} /> {isPending ? "Saving…" : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
