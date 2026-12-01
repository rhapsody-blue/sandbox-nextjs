// @vitest-environment node
import { describe, it, expect } from "vitest";
import { createLogger, errorFields } from "@/lib/logger";

function captureLogger() {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger({
    level: "info",
    destination: {
      write(line: string) {
        lines.push(JSON.parse(line));
      },
    },
  });
  return { logger, lines };
}

describe("createLogger", () => {
  it("writes JSON lines with the service name", () => {
    const { logger, lines } = captureLogger();

    logger.info({ taskId: "1" }, "Task loaded");

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      service: "sandbox-nextjs",
      taskId: "1",
      msg: "Task loaded",
      level: 30,
    });
  });

  it("redacts sensitive fields at the top level and when nested", () => {
    const { logger, lines } = captureLogger();

    logger.info(
      {
        password: "top-secret",
        request: { headers: { authorization: "Bearer abc", cookie: "sid=1" } },
        safe: "visible",
      },
      "Redaction"
    );

    expect(lines[0]).toMatchObject({
      password: "[REDACTED]",
      request: { headers: { authorization: "[REDACTED]", cookie: "[REDACTED]" } },
      safe: "visible",
    });
    expect(JSON.stringify(lines[0])).not.toMatch(/top-secret|Bearer abc|sid=1/);
  });

  it("skips entries below the configured level", () => {
    const { logger, lines } = captureLogger();

    logger.debug("Hidden");

    expect(lines).toHaveLength(0);
  });
});

describe("errorFields", () => {
  it("returns the error name without the message", () => {
    const fields = errorFields(new TypeError("password=secret"));

    expect(fields).toEqual({ errorType: "TypeError" });
  });

  it("includes a string code from the error or its cause chain", () => {
    const dbError = Object.assign(new Error("duplicate key"), { code: "23505" });
    const wrapped = new Error("Failed query", { cause: dbError });

    expect(errorFields(dbError)).toEqual({ errorType: "Error", errorCode: "23505" });
    expect(errorFields(wrapped)).toEqual({ errorType: "Error", errorCode: "23505" });
  });

  it("describes non-Error values by type", () => {
    expect(errorFields("boom")).toEqual({ errorType: "string" });
    expect(errorFields(undefined)).toEqual({ errorType: "undefined" });
  });
});
