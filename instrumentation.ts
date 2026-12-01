import type { Instrumentation } from "next";

/**
 * Logs unexpected server errors (rendering, Route Handlers, Server Actions and
 * proxy) once, with route context. Errors that a Server Action catches itself
 * never reach this hook, so actions log those failures directly.
 *
 * Only identifying fields are logged: no error message, stack, request
 * headers or query string, which can contain secrets.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context
) => {
  // Pino depends on Node.js APIs; skip the Edge runtime.
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { errorFields, logger } = await import("@/lib/logger");
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String(error.digest)
      : undefined;

  logger.error(
    {
      ...errorFields(error),
      digest,
      method: request.method,
      path: request.path.split("?")[0],
      routePath: context.routePath,
      routeType: context.routeType,
    },
    "Request failed"
  );
};
