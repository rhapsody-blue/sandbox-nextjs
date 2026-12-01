"use client";

import { useState, useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Trash2, AlertCircle } from "lucide-react";
import type { FormState } from "@/lib/constants/task";

export type { FormState };

interface DeleteTaskButtonProps {
  taskId: string;
  onDelete?: (prevState: FormState, formData: FormData) => Promise<FormState>;
}

export function DeleteTaskButton({ taskId, onDelete }: DeleteTaskButtonProps) {
  const [open, setOpen] = useState(false);

  // Placeholder action for now (will be replaced with actual Server Action)
  const deleteAction = onDelete || (async () => ({ success: false }));
  const [state, formAction, isPending] = useActionState(deleteAction, {
    success: false,
  });

  return (
    <>
      {state.errors?._form && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="size-4" />
          <AlertDescription>
            {Array.isArray(state.errors._form)
              ? state.errors._form.join(", ")
              : state.errors._form}
          </AlertDescription>
        </Alert>
      )}

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" size="sm">
            <Trash2 className="size-4 mr-2" />
            Delete
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this task? This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <form action={formAction}>
              <input type="hidden" name="taskId" value={taskId} />
              <Button type="submit" variant="destructive" disabled={isPending}>
                {isPending ? "Deleting..." : "Delete"}
              </Button>
            </form>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
