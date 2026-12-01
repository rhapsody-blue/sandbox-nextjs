import { notFound } from "next/navigation";
import { TaskDetail } from "@/components/tasks/task-detail";
import type { Task } from "@/lib/db/schema";

// Temporary mock data
const mockTasks: Task[] = [
  {
    id: "1",
    title: "Sample Task 1",
    description: "This is a sample task description with more details",
    status: "TODO",
    priority: "MEDIUM",
    dueDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "2",
    title: "Sample Task 2",
    description: "Another sample task with different status",
    status: "IN_PROGRESS",
    priority: "HIGH",
    dueDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

interface TaskDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { id } = await params;

  // TODO: Replace with actual database query
  const task = mockTasks.find((t) => t.id === id);

  if (!task) {
    notFound();
  }

  return <TaskDetail task={task} />;
}
