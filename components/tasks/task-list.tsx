"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleAlert, ListTodo, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/tasks/status-badge";
import { deleteTask } from "@/lib/actions/tasks";
import type { Task } from "@/lib/db/schema";

interface TaskListProps {
  tasks: Task[];
}

export function TaskList({ tasks }: TaskListProps) {
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, startDeleteTransition] = useTransition();

  function handleDelete(task: Task) {
    startDeleteTransition(async () => {
      const result = await deleteTask(task.id);
      if (result && !result.success) {
        const message = result.errors?._form;
        setDeleteError(
          Array.isArray(message)
            ? message.join(", ")
            : message || "Unable to delete this task."
        );
      }
      setTaskToDelete(null);
    });
  }

  return (
    <>
      {deleteError && (
        <div className="mb-4">
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{deleteError}</AlertDescription>
          </Alert>
        </div>
      )}

      <Card className="gap-0 rounded-lg p-0 shadow-sm ring-1 ring-foreground/5">
        {tasks.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableHead className="pl-5">Task</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => (
                <TableRow key={task.id}>
                  <TableCell className="max-w-0 pl-5">
                    <Link className="grid gap-1" href={`/tasks/${task.id}`}>
                      <strong className="truncate font-medium text-foreground hover:text-primary">
                        {task.title}
                      </strong>
                      {task.description && (
                        <span className="truncate text-xs text-muted-foreground">
                          {task.description}
                        </span>
                      )}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={task.status} />
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <Button
                      aria-label={`Delete ${task.title}`}
                      variant="ghost"
                      size="icon"
                      type="button"
                      onClick={() => {
                        setDeleteError("");
                        setTaskToDelete(task);
                      }}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center">
            <ListTodo className="mb-3 size-8 text-muted-foreground" />
            <h2 className="mb-1 text-base font-semibold">No tasks yet</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Create a task to get started.
            </p>
            <Button asChild variant="outline">
              <Link href="/tasks/new">Create task</Link>
            </Button>
          </div>
        )}
      </Card>

      <AlertDialog
        open={taskToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setTaskToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task?</AlertDialogTitle>
            <AlertDialogDescription>
              {taskToDelete
                ? `Delete "${taskToDelete.title}"? This action cannot be undone.`
                : "This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={() => {
                if (taskToDelete) handleDelete(taskToDelete);
              }}
            >
              Delete task
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
