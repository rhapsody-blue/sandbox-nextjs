import { PageContent } from "@/components/layout/page-content";

/** Placeholder shown while page content that reads request data streams in. */
export function PageLoading() {
  return (
    <PageContent>
      <div className="flex min-h-60 flex-col items-center justify-center p-8 text-center text-sm text-muted-foreground">
        Loading…
      </div>
    </PageContent>
  );
}
