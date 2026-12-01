import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit, ArrowLeft } from "lucide-react";
import type { Task } from "@/lib/db/schema";
import { cn } from "@/lib/utils";
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_COLORS,
  TASK_STATUS_LABELS,
} from "@/lib/constants/task";
import { DeleteTaskButton } from "./delete-task-button";

interface TaskDetailProps {
  task: Task;
}

export function TaskDetail({ task }: TaskDetailProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/" aria-label="Back to tasks">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold flex-1">{task.title}</h1>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/tasks/${task.id}/edit`}>
            <Edit className="size-4 mr-2" />
            Edit
          </Link>
        </Button>
        <DeleteTaskButton taskId={task.id} />
      </div>

      <Card className="px-4">
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-medium text-muted-foreground mb-2">
              Status
            </h2>
            <Badge
              className={cn(TASK_STATUS_COLORS[task.status])}
              variant="secondary"
            >
              {TASK_STATUS_LABELS[task.status]}
            </Badge>
          </div>

          <div>
            <h2 className="text-sm font-medium text-muted-foreground mb-2">
              Priority
            </h2>
            <p>{TASK_PRIORITY_LABELS[task.priority]}</p>
          </div>

          {task.description && (
            <div>
              <h2 className="text-sm font-medium text-muted-foreground mb-2">
                Description
              </h2>
              <p className="whitespace-pre-wrap">{task.description}</p>
            </div>
          )}

          {task.dueDate && (
            <div>
              <h2 className="text-sm font-medium text-muted-foreground mb-2">
                Due Date
              </h2>
              <p>{new Date(task.dueDate).toLocaleDateString()}</p>
            </div>
          )}

          <div className="pt-4 border-t border-border">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Created:</span>{" "}
                {new Date(task.createdAt).toLocaleString()}
              </div>
              <div>
                <span className="text-muted-foreground">Updated:</span>{" "}
                {new Date(task.updatedAt).toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
