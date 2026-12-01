"use client";

import { useEffect } from "react";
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
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageContent>
      <Alert variant="destructive">
        <CircleAlert />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>An unexpected error occurred. Please try again.</span>
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    </PageContent>
  );
}
