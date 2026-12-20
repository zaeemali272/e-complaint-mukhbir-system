/**
 * Credentials every browser session + email autofill.
 *
 * - Last-used email is kept in localStorage and prefilled on sign-in, so
 *   each session the user only types their password. (Sign-up verifies
 *   the email with an OTP code and the user sets a password; Clerk
 *   password sign-in must be enabled in the Clerk dashboard.)
 * - A browser-session marker (sessionStorage + a session cookie with no
 *   max-age) records that credentials were entered in THIS browser
 *   session. On a new browser session the marker is gone while the Clerk
 *   cookie may still exist; the auth provider then signs out and sends
 *   the user to /sign-in. The sign-in/sign-up pages set an "auth flow"
 *   flag when opened signed-out, so completing OTP/password/Google in
 *   the same browser session is never signed back out. Note: browsers
 *   set to "continue where you left off" may restore session cookies,
 *   in which case the session legitimately continues.
 */
export const LAST_EMAIL_KEY = "ecomplaint_last_email";
const SESSION_ACTIVE_KEY = "ecomplaint_session_active";
const AUTH_FLOW_KEY = "ecomplaint_auth_flow_started";

export function saveLastEmail(email: string): void {
  if (typeof window === "undefined" || !email) return;
  try {
    window.localStorage.setItem(LAST_EMAIL_KEY, email);
  } catch {
    // Storage unavailable: autofill simply won't happen.
  }
}

export function clearLastEmail(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LAST_EMAIL_KEY);
  } catch {
    // Ignore.
  }
}

export function getLastEmail(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(LAST_EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Called when /sign-in or /sign-up is opened: credentials are being
 * entered in this browser session, so the resulting session is valid. */
export function markAuthFlowStarted(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(AUTH_FLOW_KEY, "true");
  } catch {
    // Ignore: session cookie path still applies after sign-in.
  }
}

function hasSessionCookie(): boolean {
  return document.cookie
    .split(";")
    .some((c) => c.trim() === `${SESSION_ACTIVE_KEY}=true`);
}

export function isCurrentBrowserSession(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.sessionStorage.getItem(SESSION_ACTIVE_KEY) === "true") {
      return true;
    }
    if (window.sessionStorage.getItem(AUTH_FLOW_KEY) === "true") {
      return true;
    }
  } catch {
    // Fall through to cookie.
  }
  return hasSessionCookie();
}

export function markBrowserSessionActive(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_ACTIVE_KEY, "true");
    window.sessionStorage.removeItem(AUTH_FLOW_KEY);
  } catch {
    // Ignore.
  }
  // Session cookie: no max-age/expires, cleared when browser closes.
  document.cookie = `${SESSION_ACTIVE_KEY}=true; path=/; samesite=lax`;
}
