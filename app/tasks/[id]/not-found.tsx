import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FileQuestion } from "lucide-react";

export default function TaskNotFound() {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Card className="max-w-md px-4 text-center">
        <FileQuestion className="mx-auto size-12 text-muted-foreground" />
        <h2 className="mt-4 text-xl font-semibold">Task Not Found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The task you are looking for does not exist or has been deleted.
        </p>
        <Button asChild className="mt-6">
          <Link href="/">Back to Tasks</Link>
        </Button>
      </Card>
    </div>
  );
}
