"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useSession, useUser } from "@clerk/nextjs";
import {
  AuthCard,
  AuthError,
  AuthField,
  AuthSubmit,
  clerkErrorMessage,
  withAuthTimeout,
} from "@/components/auth/auth-ui";
import { isOtpVerified, markOtpVerified } from "@/lib/otp-gate";

/**
 * Second login step: email OTP via Clerk session reverification.
 * Password (or Google) created the session; this sends an email code
 * with session.startVerification({ level: "first_factor" }) +
 * prepareFirstFactorVerification({ strategy: "email_code", ... }) and
 * completes it with attemptFirstFactorVerification. Dashboard access
 * is gated on this in the auth provider.
 */
export function VerifyOtp() {
  const { session, isLoaded } = useSession();
  const { user } = useUser();
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const startedRef = React.useRef(false);

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const emailAddressId = user?.primaryEmailAddress?.id ?? "";

  const sendCode = React.useCallback(async () => {
    if (!session) { setError("Your session expired. Please sign in again."); return; }
    if (!emailAddressId) { setError("No email address found for this account. Please sign out and sign in again."); return; }
    setBusy(true);
    setError(null);
    try {
      const verification = await withAuthTimeout(session.startVerification({
        level: "first_factor",
      }));
      if (verification.status === "complete") {
        markOtpVerified(session.id);
        router.replace("/auth-check");
        return;
      }
      const emailFactor = verification.supportedFirstFactors?.find(
        (f) => f.strategy === "email_code"
      );
      if (!emailFactor) {
        setError(
          "Email OTP verification is not available for this account. Please sign out and try again, or contact the higher authority."
        );
        return;
      }
      await withAuthTimeout(session.prepareFirstFactorVerification({
        strategy: "email_code",
        emailAddressId:
          "emailAddressId" in emailFactor
            ? emailFactor.emailAddressId
            : emailAddressId,
      }));
      setSent(true);
    } catch (err) {
      setError(clerkErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [session, emailAddressId, router]);

  React.useEffect(() => {
    if (!isLoaded) return;
    if (!session) {
      router.replace("/sign-in");
      return;
    }
    if (isOtpVerified(session.id)) {
      router.replace("/auth-check");
      return;
    }
    if (!emailAddressId) {
      queueMicrotask(() => setError("No email address found for this account. Please sign out and sign in again."));
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;
    void sendCode();
  }, [isLoaded, session, emailAddressId, router, sendCode]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) { setError("Your session expired. Please sign in again."); return; }
    if (!sent) { setError("Code not sent yet. Tap Resend code."); return; }
    setBusy(true);
    setError(null);
    try {
      const result = await withAuthTimeout(session.attemptFirstFactorVerification({
        strategy: "email_code",
        code: code.trim(),
      }));
      if (result.status === "complete") {
        markOtpVerified(session.id);
        router.replace("/auth-check");
        return;
      }
      setError("That code did not verify. Check the code and try again.");
    } catch (err) {
      setError(clerkErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Enter OTP code"
      subtitle={
        sent
          ? `Password accepted. We sent a one-time code to ${email || "your email"}. Enter it to open your dashboard.`
          : "Sending a one-time code to your email..."
      }
    >
      <AuthError message={error} />
      <form onSubmit={onSubmit}>
        <AuthField
          label="One-time code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="Enter code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
        />
        <AuthSubmit busy={busy || !sent}>Verify and continue</AuthSubmit>
      </form>
      <button
        type="button"
        onClick={() => void sendCode()}
        disabled={busy}
        className="mt-4 w-full text-center text-sm font-medium text-gov-green hover:text-gov-green-dark disabled:opacity-60"
      >
        Resend code
      </button>
    </AuthCard>
  );
}
