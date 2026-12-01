/**
 * Returns a safe in-app path to send the user to after sign-in.
 *
 * Only same-origin absolute paths are allowed; anything else (absolute or
 * protocol-relative URLs, backslash tricks, auth routes) falls back to `/`
 * to prevent open redirects and redirect loops.
 */
export function sanitizeReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) {
    return "/";
  }

  const url = new URL(value, "http://app.invalid");
  if (url.origin !== "http://app.invalid") {
    return "/";
  }
  if (isAuthPath(url.pathname)) {
    return "/";
  }
  return `${url.pathname}${url.search}`;
}

/** Paths that must stay reachable without a session. */
export function isAuthPath(pathname: string) {
  return (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/")
  );
}
