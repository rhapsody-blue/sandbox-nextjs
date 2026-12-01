// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  getAuthConfig,
  getSessionCookieName,
  isSecureApp,
} from "@/lib/auth/config";
import { getLoginMessage, LOGIN_REASONS } from "@/lib/auth/messages";
import {
  buildFallbackLogoutUrl,
  getUsernameFromClaims,
  rewriteToBackchannel,
} from "@/lib/auth/oidc";
import { isAuthPath, sanitizeReturnTo } from "@/lib/auth/return-to";

describe("sanitizeReturnTo", () => {
  it.each([
    ["/tasks/123", "/tasks/123"],
    ["/tasks?status=DONE", "/tasks?status=DONE"],
    ["/", "/"],
    // Percent-encoded characters stay encoded, so they cannot inject headers.
    ["/%0d%0aSet-Cookie:x", "/%0d%0aSet-Cookie:x"],
  ])("keeps the in-app path %s", (value, expected) => {
    expect(sanitizeReturnTo(value)).toBe(expected);
  });

  it.each([
    [null],
    [undefined],
    [""],
    ["https://evil.example/"],
    ["//evil.example/path"],
    ["/\\evil.example"],
    ["\\\\evil.example"],
    ["tasks"],
    ["/login"],
    ["/auth/callback?code=x"],
    ["javascript:alert(1)"],
  ])("falls back to / for %s", (value) => {
    expect(sanitizeReturnTo(value)).toBe("/");
  });

  it("drops control characters", () => {
    expect(sanitizeReturnTo("/tasks\n/evil")).toBe("/");
  });
});

describe("isAuthPath", () => {
  it.each(["/login", "/auth/login", "/auth/callback", "/auth"])(
    "treats %s as public",
    (path) => {
      expect(isAuthPath(path)).toBe(true);
    }
  );

  it.each(["/", "/tasks/new", "/loginx", "/authors"])(
    "treats %s as protected",
    (path) => {
      expect(isAuthPath(path)).toBe(false);
    }
  );
});

describe("getLoginMessage", () => {
  it("maps known reasons", () => {
    expect(getLoginMessage("expired")).toBe(LOGIN_REASONS.expired);
  });

  it("ignores unknown or inherited keys", () => {
    expect(getLoginMessage("toString")).toBeUndefined();
    expect(getLoginMessage("<script>")).toBeUndefined();
    expect(getLoginMessage(undefined)).toBeUndefined();
  });
});

// Next.js types NODE_ENV as required on ProcessEnv.
const asEnv = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;

describe("auth config", () => {
  const env = {
    AUTH_ISSUER: "http://localhost:8180/realms/task-app",
    AUTH_CLIENT_ID: "task-next",
    AUTH_CLIENT_SECRET: "secret",
  };

  it("derives callback and post-logout URLs from APP_URL", () => {
    const config = getAuthConfig(asEnv({ ...env, APP_URL: "https://tasks.example" }));

    expect(config.redirectUri).toBe("https://tasks.example/auth/callback");
    expect(config.postLogoutRedirectUri).toBe("https://tasks.example/login");
    expect(config.scope).toBe("openid profile email");
    expect(config.backchannelOrigin).toBeUndefined();
  });

  it("defaults APP_URL to the local development URL", () => {
    expect(getAuthConfig(asEnv(env)).redirectUri).toBe(
      "http://localhost:3000/auth/callback"
    );
  });

  it("requires the issuer and client credentials", () => {
    expect(() => getAuthConfig(asEnv({ ...env, AUTH_CLIENT_SECRET: "" }))).toThrow(
      "AUTH_CLIENT_SECRET"
    );
  });

  it("uses secure, prefixed cookies only over HTTPS", () => {
    expect(isSecureApp(asEnv({ APP_URL: "https://tasks.example" }))).toBe(true);
    expect(getSessionCookieName(asEnv({ APP_URL: "https://tasks.example" }))).toBe(
      "__Host-session"
    );
    expect(isSecureApp(asEnv({}))).toBe(false);
    expect(getSessionCookieName(asEnv({}))).toBe("session");
  });
});

describe("rewriteToBackchannel", () => {
  const issuerOrigin = "http://localhost:8180";
  const backchannel = "http://keycloak:8080";

  it("rewrites URLs on the issuer origin", () => {
    expect(
      rewriteToBackchannel(
        "http://localhost:8180/realms/task-app/protocol/openid-connect/token",
        issuerOrigin,
        backchannel
      )
    ).toBe("http://keycloak:8080/realms/task-app/protocol/openid-connect/token");
  });

  it("leaves other origins untouched, including look-alike ports", () => {
    expect(
      rewriteToBackchannel("http://localhost:81801/x", issuerOrigin, backchannel)
    ).toBe("http://localhost:81801/x");
    expect(
      rewriteToBackchannel("https://other.example/x", issuerOrigin, backchannel)
    ).toBe("https://other.example/x");
  });
});

describe("getUsernameFromClaims", () => {
  it("prefers preferred_username (Keycloak)", () => {
    expect(
      getUsernameFromClaims({ preferred_username: "alice", email: "a@example.test" })
    ).toBe("alice");
  });

  it("falls back to cognito:username, then email, then name", () => {
    expect(getUsernameFromClaims({ "cognito:username": "bob" })).toBe("bob");
    expect(getUsernameFromClaims({ email: "c@example.test" })).toBe("c@example.test");
    expect(getUsernameFromClaims({ name: "Dana" })).toBe("Dana");
    expect(getUsernameFromClaims({ preferred_username: "" })).toBeNull();
  });
});

describe("buildFallbackLogoutUrl", () => {
  it("builds a Cognito-style logout URL", () => {
    const url = new URL(
      buildFallbackLogoutUrl({
        logoutUrl: "https://tasks.auth.ap-northeast-1.amazoncognito.com/logout",
        clientId: "abc123",
        postLogoutRedirectUri: "https://tasks.example/login",
      })!
    );

    expect(url.origin + url.pathname).toBe(
      "https://tasks.auth.ap-northeast-1.amazoncognito.com/logout"
    );
    expect(url.searchParams.get("client_id")).toBe("abc123");
    expect(url.searchParams.get("logout_uri")).toBe("https://tasks.example/login");
  });

  it("returns null without a configured logout URL", () => {
    expect(
      buildFallbackLogoutUrl({ clientId: "x", postLogoutRedirectUri: "y" })
    ).toBeNull();
  });
});
