import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TaskForm } from "@/components/tasks/task-form";
import { ArrowLeft } from "lucide-react";
import type { FormState } from "@/components/tasks/task-form";

// Placeholder action
async function createTask(
  _prevState: FormState,
  _formData: FormData
): Promise<FormState> {
  "use server";
  // TODO: Implement actual task creation logic
  return { success: false, errors: { _form: "Not yet implemented" } };
}

export default function NewTaskPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/" aria-label="Back to tasks">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <h1 className="text-3xl font-bold">Create New Task</h1>
      </div>

      <Card className="px-4">
        <TaskForm action={createTask} submitLabel="Create Task" />
      </Card>
    </div>
  );
}
