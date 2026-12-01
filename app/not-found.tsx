import Link from "next/link";
import { ListTodo } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="flex min-h-[50vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-3 grid size-[46px] place-items-center rounded-2xl bg-violet-50 text-violet-600">
        <ListTodo size={22} />
      </div>
      <h1 className="mb-2 font-heading text-2xl font-bold">Page not found</h1>
      <p className="mb-4 text-xs text-muted-foreground">
        We couldn&rsquo;t find the page you were looking for.
      </p>
      <Button asChild className="text-xs">
        <Link href="/">Return to tasks</Link>
      </Button>
    </section>
  );
}
