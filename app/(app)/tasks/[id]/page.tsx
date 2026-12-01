import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageLoading } from "@/components/layout/page-loading";
import { TaskDetail } from "@/components/tasks/task-detail";
import { requireUser } from "@/lib/auth/dal";
import { getTaskById } from "@/lib/queries/tasks";

type Params = PageProps<"/tasks/[id]">["params"];

/**
 * The content reads the session and the task at request time, so it streams
 * behind its own boundary: client navigations between task routes only
 * re-render below the shared segment, where `(app)/loading.tsx` does not
 * apply.
 */
export default function TaskDetailPage({ params }: PageProps<"/tasks/[id]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <TaskDetailContent params={params} />
    </Suspense>
  );
}

async function TaskDetailContent({ params }: { params: Params }) {
  await requireUser();
  const { id } = await params;
  const task = await getTaskById(id);

  if (!task) {
    notFound();
  }

  return <TaskDetail task={task} />;
}
