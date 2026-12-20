/**
 * Password + email OTP gate (Clerk reverification).
 *
 * Clerk free/dev has no email-code MFA second factor, so login is:
 * email + password (Clerk sign-in), then email OTP via Clerk session
 * reverification (session.startVerification + prepare/attempt
 * FirstFactorVerification with strategy "email_code") on /verify-otp.
 * Completion is recorded per browser session + Clerk session id in
 * sessionStorage; a new browser session clears it (and the existing
 * browser-session logic signs the user out first), so password + OTP
 * are asked again every session. Sign-up verifies email OTP as part
 * of registration, so it marks the gate satisfied for that session.
 */
const OTP_VERIFIED_KEY = "ecomplaint_otp_verified_session";

export function markOtpVerified(sessionId: string | null | undefined): void {
  if (typeof window === "undefined" || !sessionId) return;
  try {
    window.sessionStorage.setItem(OTP_VERIFIED_KEY, sessionId);
  } catch {
    // Storage unavailable: gate will ask again.
  }
}

export function isOtpVerified(sessionId: string | null | undefined): boolean {
  if (typeof window === "undefined" || !sessionId) return false;
  try {
    return window.sessionStorage.getItem(OTP_VERIFIED_KEY) === sessionId;
  } catch {
    return false;
  }
}

export function clearOtpVerified(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(OTP_VERIFIED_KEY);
  } catch {
    // Ignore.
  }
}
