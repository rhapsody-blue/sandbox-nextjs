import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TaskForm } from "@/components/tasks/task-form";
import { ArrowLeft } from "lucide-react";
import type { Task } from "@/lib/db/schema";
import type { FormState } from "@/components/tasks/task-form";

// Temporary mock data
const mockTasks: Task[] = [
  {
    id: "1",
    title: "Sample Task 1",
    description: "This is a sample task description",
    status: "TODO",
    priority: "MEDIUM",
    dueDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "2",
    title: "Sample Task 2",
    description: "Another sample task",
    status: "IN_PROGRESS",
    priority: "HIGH",
    dueDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

interface EditTaskPageProps {
  params: Promise<{ id: string }>;
}

// Placeholder action
async function updateTask(
  _prevState: FormState,
  _formData: FormData
): Promise<FormState> {
  "use server";
  // TODO: Implement actual task update logic
  return { success: false, errors: { _form: "Not yet implemented" } };
}

export default async function EditTaskPage({ params }: EditTaskPageProps) {
  const { id } = await params;

  // TODO: Replace with actual database query
  const task = mockTasks.find((t) => t.id === id);

  if (!task) {
    notFound();
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href={`/tasks/${id}`} aria-label="Back to task">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <h1 className="text-3xl font-bold">Edit Task</h1>
      </div>

      <Card className="px-4">
        <TaskForm task={task} action={updateTask} submitLabel="Save Changes" />
      </Card>
    </div>
  );
}
