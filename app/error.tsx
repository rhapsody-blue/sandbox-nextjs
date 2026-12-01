"use client";

import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { PageContent } from "@/components/layout/page-content";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  function retry() {
    // reset() only re-renders the segment on the client. Refresh the route as
    // well so Server Components fetch their data again (e.g. after a DB outage).
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <PageContent>
      <Alert variant="destructive">
        <CircleAlert />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>An unexpected error occurred. Please try again.</span>
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    </PageContent>
  );
}
