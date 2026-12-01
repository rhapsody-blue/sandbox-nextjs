/**
 * Authentication configuration read from environment variables.
 *
 * The app only speaks standard OpenID Connect, so switching identity
 * providers (local Keycloak, Amazon Cognito, ...) is a configuration change.
 */

/** Idle timeout: a session without activity for this long expires. */
export const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
/** Absolute session lifetime that activity cannot extend. */
export const SESSION_MAX_LIFETIME_MS = 10 * 60 * 60 * 1000;
/** Minimum interval between idle-expiry extensions, to limit DB writes. */
export const SESSION_TOUCH_INTERVAL_MS = 60 * 1000;
/** Lifetime of the cookie that carries PKCE/state/nonce during sign-in. */
export const LOGIN_TRANSACTION_MAX_AGE_S = 10 * 60;

const DEFAULT_APP_URL = "http://localhost:3000";

/** Public base URL of this application (`APP_URL`). */
export function getAppUrl(env: NodeJS.ProcessEnv = process.env): URL {
  return new URL(env.APP_URL || DEFAULT_APP_URL);
}

/**
 * Cookies are `Secure` (and use the `__Host-` prefix) only when the app is
 * served over HTTPS, so plain-HTTP local development keeps working in every
 * browser.
 */
export function isSecureApp(env: NodeJS.ProcessEnv = process.env) {
  return getAppUrl(env).protocol === "https:";
}

export function getSessionCookieName(env: NodeJS.ProcessEnv = process.env) {
  return isSecureApp(env) ? "__Host-session" : "session";
}

export const LOGIN_TRANSACTION_COOKIE = "auth_tx";

export interface AuthConfig {
  appUrl: URL;
  issuer: URL;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  postLogoutRedirectUri: string;
  scope: string;
  /**
   * Development only: origin that server-side requests to the issuer origin
   * are sent to (e.g. `http://keycloak:8080` inside Docker Compose), while
   * the issuer itself stays the browser-facing URL.
   */
  backchannelOrigin?: string;
  /**
   * Logout endpoint for providers whose discovery document has no
   * `end_session_endpoint` (Amazon Cognito: `https://<domain>/logout`).
   */
  logoutUrl?: string;
}

function required(env: NodeJS.ProcessEnv, name: string) {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} environment variable is not set`);
  }
  return value;
}

export function getAuthConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const appUrl = getAppUrl(env);
  return {
    appUrl,
    issuer: new URL(required(env, "AUTH_ISSUER")),
    clientId: required(env, "AUTH_CLIENT_ID"),
    clientSecret: required(env, "AUTH_CLIENT_SECRET"),
    redirectUri: new URL("/auth/callback", appUrl).href,
    postLogoutRedirectUri: new URL("/login", appUrl).href,
    scope: env.AUTH_SCOPE || "openid profile email",
    backchannelOrigin: env.AUTH_BACKCHANNEL_ORIGIN || undefined,
    logoutUrl: env.AUTH_LOGOUT_URL || undefined,
  };
}
