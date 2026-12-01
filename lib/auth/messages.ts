/** Reasons the login page can be opened with (`/login?reason=...`). */
export const LOGIN_REASONS = {
  expired: "Your session has expired. Please log in again.",
  failed: "Sign-in failed. Please try again.",
  unavailable: "The sign-in service is temporarily unavailable. Please try again later.",
} as const;

export type LoginReason = keyof typeof LOGIN_REASONS;

export function getLoginMessage(reason: string | undefined) {
  return reason && Object.hasOwn(LOGIN_REASONS, reason)
    ? LOGIN_REASONS[reason as LoginReason]
    : undefined;
}
