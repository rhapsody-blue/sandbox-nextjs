"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/constants/task";

export type { FormState };

interface DeleteTaskButtonProps {
  taskId: string;
  taskTitle: string;
  onDelete: (id: string) => Promise<FormState>;
}

export function DeleteTaskButton({
  taskId,
  taskTitle,
  onDelete,
}: DeleteTaskButtonProps) {
  const [open, setOpen] = useState(false);

  const deleteAction = async (): Promise<FormState> => {
    return await onDelete(taskId);
  };

  const [state, formAction, isPending] = useActionState(deleteAction, {
    success: false,
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          variant="outline"
          type="button"
          aria-label={`Delete ${taskTitle}`}
        >
          <Trash2 size={16} /> Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete task?</AlertDialogTitle>
          <AlertDialogDescription>
            Delete &ldquo;{taskTitle}&rdquo;? This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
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
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <form action={formAction}>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? "Deleting…" : "Delete task"}
            </Button>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
