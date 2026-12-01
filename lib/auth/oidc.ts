import * as client from "openid-client";
import { getAuthConfig, type AuthConfig } from "@/lib/auth/config";

/**
 * OpenID Connect client (Authorization Code + PKCE, confidential client).
 * Provider specifics are limited to configuration: see `lib/auth/config.ts`.
 */

export interface LoginTransaction {
  codeVerifier: string;
  state: string;
  nonce: string;
  returnTo: string;
}

export interface VerifiedLogin {
  issuer: string;
  subject: string;
  username: string | null;
  idToken: string;
}

/**
 * Rewrites a URL on the issuer origin to the backchannel origin. Used only for
 * server-side requests; URLs sent to the browser are never rewritten.
 */
export function rewriteToBackchannel(
  url: string,
  issuerOrigin: string,
  backchannelOrigin: string
) {
  return url === issuerOrigin || url.startsWith(`${issuerOrigin}/`)
    ? backchannelOrigin + url.slice(issuerOrigin.length)
    : url;
}

function discoveryOptions(config: AuthConfig): client.DiscoveryRequestOptions {
  const options: client.DiscoveryRequestOptions = {};
  if (config.issuer.protocol === "http:") {
    // Local development issuer only; real providers are always HTTPS.
    options.execute = [client.allowInsecureRequests];
  }
  if (config.backchannelOrigin) {
    const issuerOrigin = config.issuer.origin;
    const backchannelOrigin = new URL(config.backchannelOrigin).origin;
    // openid-client keeps this fetch for every later request of the
    // resulting configuration (token, JWKS).
    options[client.customFetch] = (url, init) =>
      // CustomFetchOptions is a structural subset of RequestInit.
      fetch(
        rewriteToBackchannel(url, issuerOrigin, backchannelOrigin),
        init as RequestInit
      );
  }
  return options;
}

let configurationPromise: Promise<client.Configuration> | undefined;

/** Discovers the provider once per process; a failure is retried next time. */
export function getOidcConfiguration(): Promise<client.Configuration> {
  if (!configurationPromise) {
    const config = getAuthConfig();
    configurationPromise = client
      .discovery(
        config.issuer,
        config.clientId,
        undefined,
        client.ClientSecretPost(config.clientSecret),
        discoveryOptions(config)
      )
      .catch((error: unknown) => {
        configurationPromise = undefined;
        throw error;
      });
  }
  return configurationPromise;
}

/** Builds the authorization request and the values to keep until callback. */
export async function startLogin(returnTo: string) {
  const config = getAuthConfig();
  const oidc = await getOidcConfiguration();
  const transaction: LoginTransaction = {
    codeVerifier: client.randomPKCECodeVerifier(),
    state: client.randomState(),
    nonce: client.randomNonce(),
    returnTo,
  };
  const url = client.buildAuthorizationUrl(oidc, {
    redirect_uri: config.redirectUri,
    scope: config.scope,
    code_challenge: await client.calculatePKCECodeChallenge(
      transaction.codeVerifier
    ),
    code_challenge_method: "S256",
    state: transaction.state,
    nonce: transaction.nonce,
  });
  return { url, transaction };
}

/**
 * Exchanges the authorization code and verifies the ID token (signature,
 * issuer, audience, expiry, nonce) as well as state and PKCE.
 */
export async function completeLogin(
  callbackParams: URLSearchParams,
  transaction: LoginTransaction
): Promise<VerifiedLogin> {
  const config = getAuthConfig();
  const oidc = await getOidcConfiguration();
  // Rebuild the callback URL from the configured redirect URI: the request
  // URL seen by the server may differ (proxies, Docker networking).
  const currentUrl = new URL(config.redirectUri);
  currentUrl.search = callbackParams.toString();

  const tokens = await client.authorizationCodeGrant(oidc, currentUrl, {
    pkceCodeVerifier: transaction.codeVerifier,
    expectedState: transaction.state,
    expectedNonce: transaction.nonce,
    idTokenExpected: true,
  });
  const claims = tokens.claims();
  if (!claims || !tokens.id_token) {
    throw new Error("ID token missing from token response");
  }

  return {
    issuer: claims.iss,
    subject: claims.sub,
    username: getUsernameFromClaims(claims),
    idToken: tokens.id_token,
  };
}

/** Display name from standard and provider-specific claims. */
export function getUsernameFromClaims(claims: Record<string, unknown>) {
  for (const key of ["preferred_username", "cognito:username", "email", "name"]) {
    const value = claims[key];
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }
  return null;
}

/**
 * Returns the provider logout URL that ends the provider session and comes
 * back to `/login`, or `null` when the provider offers none.
 */
export async function buildLogoutUrl(idToken: string | null) {
  const config = getAuthConfig();
  const oidc = await getOidcConfiguration();

  if (oidc.serverMetadata().end_session_endpoint) {
    return client.buildEndSessionUrl(oidc, {
      post_logout_redirect_uri: config.postLogoutRedirectUri,
      ...(idToken ? { id_token_hint: idToken } : {}),
    }).href;
  }
  if (config.logoutUrl) {
    return buildFallbackLogoutUrl(config);
  }
  return null;
}

/** Cognito-style logout: `client_id` and `logout_uri` query parameters. */
export function buildFallbackLogoutUrl(
  config: Pick<AuthConfig, "logoutUrl" | "clientId" | "postLogoutRedirectUri">
) {
  if (!config.logoutUrl) {
    return null;
  }
  const url = new URL(config.logoutUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("logout_uri", config.postLogoutRedirectUri);
  return url.href;
}
