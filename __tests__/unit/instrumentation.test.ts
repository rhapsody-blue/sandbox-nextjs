// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { onRequestError } from "@/instrumentation";
import { logger } from "@/lib/logger";

type Context = Parameters<typeof onRequestError>[2];

const request = {
  path: "/tasks/123?token=abc",
  method: "GET",
  headers: { cookie: "sid=1" },
};

const context: Context = {
  routerKind: "App Router",
  routePath: "/tasks/[id]",
  routeType: "render",
  renderSource: "react-server-components",
  revalidateReason: undefined,
};

describe("onRequestError", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.spyOn(logger, "error");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("logs route context and the digest without secrets", async () => {
    const error = Object.assign(new Error("password=secret"), { digest: "123456" });

    await onRequestError(error, request, context);

    expect(logger.error).toHaveBeenCalledWith(
      {
        errorType: "Error",
        digest: "123456",
        method: "GET",
        path: "/tasks/123",
        routePath: "/tasks/[id]",
        routeType: "render",
      },
      "Request failed"
    );
    const logged = JSON.stringify(vi.mocked(logger.error).mock.calls);
    expect(logged).not.toMatch(/password=secret|token=abc|sid=1/);
  });

  it("does nothing outside the Node.js runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");

    await onRequestError(new Error("boom"), request, context);

    expect(logger.error).not.toHaveBeenCalled();
  });
});
