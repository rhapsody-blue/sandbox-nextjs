import { Suspense } from "react";
import Link from "next/link";
import { Check, ListTodo } from "lucide-react";
import { UserMenu } from "@/components/layout/user-menu";

export function Sidebar() {
  return (
    <aside className="border-b bg-sidebar px-4 py-3 md:fixed md:inset-y-0 md:left-0 md:w-56 md:border-r md:border-b-0 md:p-5">
      <Link
        className="inline-flex items-center gap-2.5 font-sans text-lg font-bold tracking-tight text-foreground"
        href="/"
      >
        <span className="grid size-7 place-items-center rounded-lg bg-brand text-brand-foreground">
          <Check size={18} strokeWidth={3} />
        </span>
        <span>Task Manager</span>
      </Link>

      <nav className="mt-8 max-md:absolute max-md:top-2.5 max-md:right-4">
        <Link
          className="inline-flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-secondary-foreground hover:bg-secondary"
          href="/"
        >
          <ListTodo size={17} />
          Tasks
        </Link>
      </nav>

      <Suspense fallback={null}>
        <UserMenu />
      </Suspense>
    </aside>
  );
}
