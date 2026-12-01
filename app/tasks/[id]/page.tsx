import { notFound } from "next/navigation";
import { TaskDetail } from "@/components/tasks/task-detail";
import { getTaskById } from "@/lib/queries/tasks";

interface TaskDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { id } = await params;
  const task = await getTaskById(id);

  if (!task) {
    notFound();
  }

  return <TaskDetail task={task} />;
}
