import { PageContent } from "@/components/layout/page-content";

export default function Loading() {
  return (
    <PageContent>
      <div className="flex min-h-60 flex-col items-center justify-center p-8 text-center text-sm text-muted-foreground">
        Loading…
      </div>
    </PageContent>
  );
}
