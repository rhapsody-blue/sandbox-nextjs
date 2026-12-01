import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { PageLoading } from "@/components/layout/page-loading";
import { TaskForm } from "@/components/tasks/task-form";
import { Card } from "@/components/ui/card";
import { updateTask } from "@/lib/actions/tasks";
import { requireUser } from "@/lib/auth/dal";
import { getTaskById } from "@/lib/queries/tasks";

type Params = PageProps<"/tasks/[id]/edit">["params"];

/** See `../page.tsx` for why the content has its own Suspense boundary. */
export default function EditTaskPage({ params }: PageProps<"/tasks/[id]/edit">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <EditTaskContent params={params} />
    </Suspense>
  );
}

async function EditTaskContent({ params }: { params: Params }) {
  await requireUser();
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
