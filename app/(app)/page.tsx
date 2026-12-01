import Link from "next/link";
import { Plus } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { TaskList } from "@/components/tasks/task-list";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/dal";
import { getTasks } from "@/lib/queries/tasks";

export default async function HomePage() {
  await requireUser();
  const tasks = await getTasks();

  return (
    <PageContent>
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="mb-1 font-heading text-2xl font-bold text-foreground">
            Tasks
          </h1>
          <p className="m-0 text-sm text-muted-foreground">
            Create and manage your tasks.
          </p>
        </div>
        <Button asChild className="gap-2">
          <Link href="/tasks/new">
            <Plus size={17} />
            New task
          </Link>
        </Button>
      </div>

      <TaskList tasks={tasks} />
    </PageContent>
  );
}
