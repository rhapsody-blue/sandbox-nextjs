// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * openid-client is replaced so the OIDC module can be tested without an
 * identity provider. Protocol verification itself (signatures, state, PKCE,
 * nonce) is openid-client's job; these tests check that the module wires the
 * right configuration and values into it.
 */
const client = vi.hoisted(() => {
  const customFetch = Symbol("customFetch");
  const allowInsecureRequests = vi.fn();
  return {
    customFetch,
    allowInsecureRequests,
    discovery: vi.fn(),
    ClientSecretPost: vi.fn((secret: string) => ({ kind: "client_secret_post", secret })),
    randomPKCECodeVerifier: vi.fn(() => "verifier-123"),
    randomState: vi.fn(() => "state-123"),
    randomNonce: vi.fn(() => "nonce-123"),
    calculatePKCECodeChallenge: vi.fn(async () => "challenge-123"),
    buildAuthorizationUrl: vi.fn(
      (_config: unknown, params: Record<string, string>) =>
        new URL(`http://localhost:8180/auth?${new URLSearchParams(params)}`)
    ),
    authorizationCodeGrant: vi.fn(),
    buildEndSessionUrl: vi.fn(
      (_config: unknown, params: Record<string, string>) =>
        new URL(`http://localhost:8180/logout?${new URLSearchParams(params)}`)
    ),
  };
});

vi.mock("openid-client", () => client);

type OidcModule = typeof import("@/lib/auth/oidc");

const ENV = {
  APP_URL: "http://localhost:3000",
  AUTH_ISSUER: "http://localhost:8180/realms/task-app",
  AUTH_CLIENT_ID: "task-next",
  AUTH_CLIENT_SECRET: "test-secret",
};

function fakeConfiguration(metadata: Record<string, unknown> = {}) {
  return {
    serverMetadata: () => ({
      issuer: ENV.AUTH_ISSUER,
      end_session_endpoint: `${ENV.AUTH_ISSUER}/protocol/openid-connect/logout`,
      ...metadata,
    }),
  };
}

/** Fresh module per test: the discovered configuration is cached per process. */
async function loadOidc(): Promise<OidcModule> {
  vi.resetModules();
  return import("@/lib/auth/oidc");
}

function discoveryOptions() {
  return client.discovery.mock.calls[0][4] as Record<string | symbol, unknown>;
}

describe("OIDC client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const [key, value] of Object.entries(ENV)) {
      vi.stubEnv(key, value);
    }
    vi.stubEnv("AUTH_BACKCHANNEL_ORIGIN", "");
    vi.stubEnv("AUTH_LOGOUT_URL", "");
    client.discovery.mockResolvedValue(fakeConfiguration());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("getOidcConfiguration", () => {
    it("discovers the issuer as a confidential client", async () => {
      const { getOidcConfiguration } = await loadOidc();

      await getOidcConfiguration();

      const [issuer, clientId, metadata, clientAuth] = client.discovery.mock.calls[0];
      expect(issuer).toEqual(new URL(ENV.AUTH_ISSUER));
      expect(clientId).toBe("task-next");
      expect(metadata).toBeUndefined();
      expect(clientAuth).toEqual({ kind: "client_secret_post", secret: "test-secret" });
    });

    it("allows plain HTTP only for an HTTP issuer", async () => {
      const { getOidcConfiguration } = await loadOidc();
      await getOidcConfiguration();
      expect(discoveryOptions().execute).toEqual([client.allowInsecureRequests]);

      vi.stubEnv("AUTH_ISSUER", "https://cognito-idp.ap-northeast-1.amazonaws.com/pool");
      client.discovery.mockClear();
      const secure = await loadOidc();
      await secure.getOidcConfiguration();
      expect(discoveryOptions().execute).toBeUndefined();
    });

    it("sends server-side requests to the backchannel origin when configured", async () => {
      vi.stubEnv("AUTH_BACKCHANNEL_ORIGIN", "http://keycloak:8080");
      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(new Response("{}"));
      const { getOidcConfiguration } = await loadOidc();

      await getOidcConfiguration();
      const customFetch = discoveryOptions()[client.customFetch] as (
        url: string,
        init: RequestInit
      ) => Promise<Response>;
      await customFetch(`${ENV.AUTH_ISSUER}/protocol/openid-connect/token`, {
        method: "POST",
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        "http://keycloak:8080/realms/task-app/protocol/openid-connect/token",
        { method: "POST" }
      );
      fetchSpy.mockRestore();
    });

    it("does not rewrite requests without a backchannel origin", async () => {
      const { getOidcConfiguration } = await loadOidc();

      await getOidcConfiguration();

      expect(discoveryOptions()[client.customFetch]).toBeUndefined();
    });

    it("discovers once and reuses the configuration", async () => {
      const { getOidcConfiguration } = await loadOidc();

      const [first, second] = await Promise.all([
        getOidcConfiguration(),
        getOidcConfiguration(),
      ]);

      expect(first).toBe(second);
      expect(client.discovery).toHaveBeenCalledTimes(1);
    });

    it("retries discovery after a failure", async () => {
      client.discovery
        .mockRejectedValueOnce(new TypeError("fetch failed"))
        .mockResolvedValueOnce(fakeConfiguration());
      const { getOidcConfiguration } = await loadOidc();

      await expect(getOidcConfiguration()).rejects.toThrow("fetch failed");
      await expect(getOidcConfiguration()).resolves.toBeDefined();
      expect(client.discovery).toHaveBeenCalledTimes(2);
    });
  });

  describe("startLogin", () => {
    it("builds an authorization request with PKCE, state and nonce", async () => {
      const { startLogin } = await loadOidc();

      const { url, transaction } = await startLogin("/tasks/new");

      expect(transaction).toEqual({
        codeVerifier: "verifier-123",
        state: "state-123",
        nonce: "nonce-123",
        returnTo: "/tasks/new",
      });
      expect(client.calculatePKCECodeChallenge).toHaveBeenCalledWith("verifier-123");
      expect(client.buildAuthorizationUrl.mock.calls[0][1]).toEqual({
        redirect_uri: "http://localhost:3000/auth/callback",
        scope: "openid profile email",
        code_challenge: "challenge-123",
        code_challenge_method: "S256",
        state: "state-123",
        nonce: "nonce-123",
      });
      // The verifier itself never leaves the server.
      expect(url.searchParams.get("code_challenge")).toBe("challenge-123");
      expect(url.href).not.toContain("verifier-123");
    });

    it("uses a custom scope when configured", async () => {
      vi.stubEnv("AUTH_SCOPE", "openid email");
      const { startLogin } = await loadOidc();

      await startLogin("/");

      expect(client.buildAuthorizationUrl.mock.calls[0][1]).toMatchObject({
        scope: "openid email",
      });
    });
  });

  describe("completeLogin", () => {
    const transaction = {
      codeVerifier: "verifier-123",
      state: "state-123",
      nonce: "nonce-123",
      returnTo: "/",
    };

    it("verifies the response against the transaction and maps the claims", async () => {
      client.authorizationCodeGrant.mockResolvedValue({
        id_token: "id-token-123",
        claims: () => ({
          iss: ENV.AUTH_ISSUER,
          sub: "subject-123",
          preferred_username: "alice",
        }),
      });
      const { completeLogin } = await loadOidc();

      const login = await completeLogin(
        new URLSearchParams({ code: "code-123", state: "state-123" }),
        transaction
      );

      expect(login).toEqual({
        issuer: ENV.AUTH_ISSUER,
        subject: "subject-123",
        username: "alice",
        idToken: "id-token-123",
      });
      const [, currentUrl, checks] = client.authorizationCodeGrant.mock.calls[0];
      // Rebuilt from the configured redirect URI, not the request URL.
      expect((currentUrl as URL).href).toBe(
        "http://localhost:3000/auth/callback?code=code-123&state=state-123"
      );
      expect(checks).toEqual({
        pkceCodeVerifier: "verifier-123",
        expectedState: "state-123",
        expectedNonce: "nonce-123",
        idTokenExpected: true,
      });
    });

    it("rejects a token response without an ID token", async () => {
      client.authorizationCodeGrant.mockResolvedValue({
        claims: () => undefined,
      });
      const { completeLogin } = await loadOidc();

      await expect(
        completeLogin(new URLSearchParams({ code: "x" }), transaction)
      ).rejects.toThrow("ID token missing");
    });

    it("propagates verification failures", async () => {
      client.authorizationCodeGrant.mockRejectedValue(new Error("unexpected state"));
      const { completeLogin } = await loadOidc();

      await expect(
        completeLogin(new URLSearchParams({ code: "x" }), transaction)
      ).rejects.toThrow("unexpected state");
    });
  });

  describe("buildLogoutUrl", () => {
    it("uses the end_session_endpoint with the ID token hint", async () => {
      const { buildLogoutUrl } = await loadOidc();

      const url = new URL((await buildLogoutUrl("id-token-123"))!);

      expect(client.buildEndSessionUrl.mock.calls[0][1]).toEqual({
        post_logout_redirect_uri: "http://localhost:3000/login",
        id_token_hint: "id-token-123",
      });
      expect(url.pathname).toBe("/logout");
    });

    it("omits the ID token hint when none is stored", async () => {
      const { buildLogoutUrl } = await loadOidc();

      await buildLogoutUrl(null);

      expect(client.buildEndSessionUrl.mock.calls[0][1]).toEqual({
        post_logout_redirect_uri: "http://localhost:3000/login",
      });
    });

    it("falls back to AUTH_LOGOUT_URL without an end_session_endpoint", async () => {
      client.discovery.mockResolvedValue(
        fakeConfiguration({ end_session_endpoint: undefined })
      );
      vi.stubEnv("AUTH_LOGOUT_URL", "https://tasks.auth.example.test/logout");
      const { buildLogoutUrl } = await loadOidc();

      const url = new URL((await buildLogoutUrl("id-token-123"))!);

      expect(client.buildEndSessionUrl).not.toHaveBeenCalled();
      expect(url.origin + url.pathname).toBe("https://tasks.auth.example.test/logout");
      expect(url.searchParams.get("client_id")).toBe("task-next");
      expect(url.searchParams.get("logout_uri")).toBe("http://localhost:3000/login");
    });

    it("returns null when the provider offers no logout", async () => {
      client.discovery.mockResolvedValue(
        fakeConfiguration({ end_session_endpoint: undefined })
      );
      const { buildLogoutUrl } = await loadOidc();

      expect(await buildLogoutUrl("id-token-123")).toBeNull();
    });
  });
});
