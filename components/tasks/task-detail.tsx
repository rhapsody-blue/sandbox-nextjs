import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { DeleteTaskButton } from "@/components/tasks/delete-task-button";
import { StatusBadge } from "@/components/tasks/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { deleteTask } from "@/lib/actions/tasks";
import type { Task } from "@/lib/db/schema";

interface TaskDetailProps {
  task: Task;
}

export function TaskDetail({ task }: TaskDetailProps) {
  return (
    <PageContent narrow>
      <Link
        className="mb-6 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
        href="/"
      >
        <ArrowLeft size={16} /> Back to tasks
      </Link>

      <Card className="gap-0 rounded-xl p-7 shadow-sm ring-1 ring-foreground/5 max-md:p-5">
        <div className="mb-5 flex items-center gap-3">
          <StatusBadge status={task.status} />
        </div>
        <h1 className="mb-3 break-words font-heading text-[28px] font-bold tracking-tight text-foreground max-md:text-2xl">
          {task.title}
        </h1>
        <p className="mb-6 min-h-10 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {task.description || "No description has been added."}
        </p>
        <div className="flex justify-end gap-2 border-t pt-5">
          <DeleteTaskButton
            taskId={task.id}
            taskTitle={task.title}
            onDelete={deleteTask}
          />
          <Button asChild className="text-xs">
            <Link href={`/tasks/${task.id}/edit`}>Edit task</Link>
          </Button>
        </div>
      </Card>
    </PageContent>
  );
}
