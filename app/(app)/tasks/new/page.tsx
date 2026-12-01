import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { TaskForm } from "@/components/tasks/task-form";
import { Card } from "@/components/ui/card";
import { createTask } from "@/lib/actions/tasks";
import { RequireSession } from "@/components/auth/require-session";

export default function NewTaskPage() {
  return (
    <PageContent narrow>
      <Suspense fallback={null}>
        <RequireSession />
      </Suspense>

      <Link
        className="mb-6 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
        href="/"
      >
        <ArrowLeft size={16} /> Back to tasks
      </Link>

      <div className="mb-5">
        <div className="mb-2 text-[10px] font-bold tracking-[1.25px] text-muted-foreground">
          TASK DETAILS
        </div>
        <h1 className="mb-1.5 font-heading text-[28px] font-bold tracking-tight text-foreground max-md:text-2xl">
          Create a task
        </h1>
        <p className="m-0 text-xs text-muted-foreground">
          Write it down, then make it happen.
        </p>
      </div>

      <Card className="gap-0 rounded-xl p-6 shadow-sm ring-1 ring-foreground/5 max-md:p-4">
        <TaskForm action={createTask} submitLabel="Create task" />
      </Card>
    </PageContent>
  );
}
