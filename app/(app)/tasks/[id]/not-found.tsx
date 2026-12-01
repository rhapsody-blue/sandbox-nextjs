import Link from "next/link";
import { ArrowLeft, CircleAlert } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function TaskNotFound() {
  return (
    <PageContent narrow>
      <Link
        className="mb-6 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
        href="/"
      >
        <ArrowLeft size={16} /> Back to tasks
      </Link>
      <Alert variant="destructive">
        <CircleAlert />
        <AlertDescription>Task not found.</AlertDescription>
      </Alert>
    </PageContent>
  );
}
