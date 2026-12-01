import pino, { type DestinationStream, type Logger } from "pino";

/**
 * Server-side structured logger.
 *
 * Logs are JSON lines written to standard output. Do not import this module
 * from Client Components: Pino depends on Node.js APIs.
 */

const sensitiveFields = [
  "password",
  "token",
  "secret",
  "authorization",
  "Authorization",
  "cookie",
  "set-cookie",
  "apiKey",
  "api_key",
  "x-api-key",
  "clientSecret",
  "client_secret",
  "accessToken",
  "access_token",
  "refreshToken",
  "refresh_token",
  "idToken",
  "id_token",
];

// Redact sensitive keys at the top level and up to five nested levels.
const redactionPaths = sensitiveFields.flatMap((field) =>
  Array.from({ length: 6 }, (_, depth) => `${"*.".repeat(depth)}${field}`)
);

/**
 * Creates a logger with the application's base fields and redaction rules.
 * The parameters are meant for tests; the application uses `logger`, whose
 * minimum level comes from `LOG_LEVEL` (default `info`).
 */
export function createLogger({
  destination,
  level = process.env.LOG_LEVEL || "info",
}: { destination?: DestinationStream; level?: string } = {}): Logger {
  const options = {
    level,
    base: { service: "sandbox-nextjs" },
    redact: { paths: redactionPaths, censor: "[REDACTED]" },
  };
  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();

/**
 * Returns log fields that identify an error without its message or stack,
 * which can contain secrets such as connection strings or submitted data.
 * Database driver errors also expose their SQLSTATE `code` (e.g. "23505"),
 * which is safe to log. Wrapped errors are inspected through `cause`.
 */
export function errorFields(error: unknown): {
  errorType: string;
  errorCode?: string;
} {
  if (!(error instanceof Error)) {
    return { errorType: typeof error };
  }

  const code = findErrorCode(error);
  return code ? { errorType: error.name, errorCode: code } : { errorType: error.name };
}

function findErrorCode(error: unknown, depth = 0): string | undefined {
  if (depth > 5 || typeof error !== "object" || error === null) {
    return undefined;
  }
  const { code, cause } = error as { code?: unknown; cause?: unknown };
  if (typeof code === "string") {
    return code;
  }
  return findErrorCode(cause, depth + 1);
}
