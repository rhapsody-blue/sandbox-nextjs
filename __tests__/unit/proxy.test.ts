// @vitest-environment node
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

function request(path: string, cookie?: string) {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { cookie } : {},
  });
}

describe("proxy", () => {
  it("redirects requests without a session cookie to the login page", () => {
    const response = proxy(request("/tasks/123?tab=info"));

    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("returnTo")).toBe("/tasks/123?tab=info");
  });

  it("omits returnTo for the home page", () => {
    const response = proxy(request("/"));

    expect(response.headers.get("location")).toBe("http://localhost:3000/login");
  });

  it("lets requests with a session cookie through", () => {
    const response = proxy(request("/tasks/new", "session=token"));

    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["/login", "/auth/login", "/auth/callback?code=x"])(
    "lets %s through without a session",
    (path) => {
      expect(proxy(request(path)).headers.get("location")).toBeNull();
    }
  );
});
