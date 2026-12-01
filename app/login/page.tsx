import { Suspense } from "react";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { getLoginMessage } from "@/lib/auth/messages";
import { sanitizeReturnTo } from "@/lib/auth/return-to";

export const metadata: Metadata = {
  title: "Log in · Task Manager",
};

function loginHref(returnTo: string) {
  return returnTo === "/"
    ? "/auth/login"
    : `/auth/login?${new URLSearchParams({ returnTo })}`;
}

function LoginActions({
  message,
  returnTo = "/",
}: {
  message?: string;
  returnTo?: string;
}) {
  return (
    <>
      {message && (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {message}
        </p>
      )}
      <Button asChild className="mt-6 w-full">
        {/* A plain link (not next/link): the route handler redirects to the
            identity provider, which must not be prefetched. */}
        <a href={loginHref(returnTo)}>Log in</a>
      </Button>
    </>
  );
}

async function LoginActionsFromSearchParams({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  return (
    <LoginActions
      message={getLoginMessage(first(params.reason))}
      returnTo={sanitizeReturnTo(first(params.returnTo))}
    />
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-screen place-items-center px-6 py-12">
      <section className="w-full max-w-sm rounded-xl border bg-card p-8 text-card-foreground shadow-sm">
        <div className="mb-6 grid size-11 place-items-center rounded-xl bg-brand text-brand-foreground">
          <span className="text-xl font-bold">T</span>
        </div>
        <h1 className="font-heading text-2xl font-bold">
          Welcome to Task Manager
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Sign in to create and manage your tasks. You will be redirected to
          the sign-in page to securely authenticate.
        </p>
        {/* searchParams are request-time data: keep the static shell
            prerenderable (Cache Components). */}
        <Suspense fallback={<LoginActions />}>
          <LoginActionsFromSearchParams searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}
