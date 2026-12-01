import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { TaskForm } from "@/components/tasks/task-form";
import { Card } from "@/components/ui/card";
import { updateTask } from "@/lib/actions/tasks";
import { getTaskById } from "@/lib/queries/tasks";

interface EditTaskPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditTaskPage({ params }: EditTaskPageProps) {
  const { id } = await params;
  const task = await getTaskById(id);

  if (!task) {
    notFound();
  }

  const updateTaskWithId = updateTask.bind(null, id);

  return (
    <PageContent narrow>
      <Link
        className="mb-6 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
        href={`/tasks/${id}`}
      >
        <ArrowLeft size={16} /> Back to task
      </Link>

      <div className="mb-5">
        <div className="mb-2 text-[10px] font-bold tracking-[1.25px] text-muted-foreground">
          TASK DETAILS
        </div>
        <h1 className="mb-1.5 font-heading text-[28px] font-bold tracking-tight text-foreground max-md:text-2xl">
          Edit task
        </h1>
        <p className="m-0 text-xs text-muted-foreground">
          Make changes to keep things up to date.
        </p>
      </div>

      <Card className="gap-0 rounded-xl p-6 shadow-sm ring-1 ring-foreground/5 max-md:p-4">
        <TaskForm
          task={task}
          action={updateTaskWithId}
          submitLabel="Save changes"
        />
      </Card>
    </PageContent>
  );
}
