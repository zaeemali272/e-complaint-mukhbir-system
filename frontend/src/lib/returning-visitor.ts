/**
 * Returning-visitor flag: set once a user has signed up / signed in.
 * First-time visitors see the homepage; on later visits, if they are not
 * currently signed in, the homepage redirects them straight to /sign-in.
 * Stored in both localStorage and a cookie so it survives either being
 * cleared alone. Only the homepage reads it — auth/staff pages never
 * redirect, so there is no loop.
 */
export const RETURNING_VISITOR_KEY = "ecomplaint_returning_visitor";

export function markReturningVisitor(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RETURNING_VISITOR_KEY, "true");
  } catch {
    // Storage unavailable (private mode): cookie below still applies.
  }
  document.cookie = `${RETURNING_VISITOR_KEY}=true; path=/; max-age=${
    60 * 60 * 24 * 365
  }; samesite=lax`;
}

export function isReturningVisitor(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.localStorage.getItem(RETURNING_VISITOR_KEY) === "true") {
      return true;
    }
  } catch {
    // Fall through to cookie check.
  }
  return document.cookie
    .split(";")
    .some((c) => c.trim() === `${RETURNING_VISITOR_KEY}=true`);
}
