import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TaskList } from "@/components/tasks/task-list";
import { Plus } from "lucide-react";
import type { Task } from "@/lib/db/schema";

// Temporary mock data for development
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

export default function HomePage() {
  // TODO: Replace with actual database query
  const tasks = mockTasks;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Tasks</h1>
        <Button asChild>
          <Link href="/tasks/new">
            <Plus className="size-4 mr-2" />
            New Task
          </Link>
        </Button>
      </div>

      <TaskList tasks={tasks} />
    </div>
  );
}
