"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSignUp } from "@clerk/nextjs";
import {
  AuthCard,
  AuthError,
  AuthField,
  AuthSubmit,
  GoogleButton,
  clerkErrorMessage,
} from "@/components/auth/auth-ui";
import { saveLastEmail } from "@/lib/browser-session";
import { markOtpVerified } from "@/lib/otp-gate";

type Step = "form" | "otp" | "missing-password";

/**
 * Custom Clerk citizen registration: email + password, then email OTP
 * verification. Also completes half-created accounts (started before
 * password was required, or via Google/email-code): when Clerk reports
 * missing_requirements with password missing, a password field is shown
 * and signUp.update({ password }) finishes the account instead of the
 * old dead-end "Fill in missing fields" screen.
 */
export function CustomSignUp() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [step, setStep] = React.useState<Step>("form");
  const [error, setError] = React.useState<string | null>(null);
  const busy = fetchStatus === "fetching";
  const resumedRef = React.useRef(false);

  const finish = React.useCallback(async () => {
    const { error: finalizeError } = await signUp.finalize();
    if (finalizeError) {
      setError(clerkErrorMessage(finalizeError));
      return;
    }
    // Registration already verified email OTP + password this session.
    markOtpVerified(signUp.createdSessionId);
    router.replace("/auth-check");
  }, [router, signUp]);

  /** Decide next step from current Clerk sign-up state. Returns true if handled. */
  const advance = React.useCallback(async (): Promise<boolean> => {
    if (signUp.status === "complete") {
      await finish();
      return true;
    }
    if (
      signUp.missingFields?.includes("password") ||
      (signUp.status === "missing_requirements" && !signUp.hasPassword)
    ) {
      setStep("missing-password");
      return true;
    }
    if (signUp.unverifiedFields?.includes("email_address")) {
      const { error: sendError } = await signUp.verifications.sendEmailCode();
      if (sendError) {
        setError(clerkErrorMessage(sendError));
        return true;
      }
      setStep("otp");
      return true;
    }
    return false;
  }, [finish, signUp]);

  // Resume a half-created account (e.g. returning from Google with
  // password still missing, or an abandoned earlier attempt).
  React.useEffect(() => {
    if (resumedRef.current || !signUp.id) return;
    if (
      signUp.status === "missing_requirements" ||
      signUp.unverifiedFields?.length
    ) {
      resumedRef.current = true;
      queueMicrotask(() => void advance());
    }
  }, [signUp, advance]);

  async function onFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    saveLastEmail(email.trim());
    const { error: createError } = await signUp.password({
      emailAddress: email.trim(),
      password,
    });
    if (createError) {
      // Existing half-created attempt for this email: try to resume it.
      if (await advance()) return;
      setError(clerkErrorMessage(createError));
      return;
    }
    if (!(await advance())) {
      setError("Registration could not continue. Please try again.");
    }
  }

  async function onMissingPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: updateError } = await signUp.update({ password });
    if (updateError) {
      setError(clerkErrorMessage(updateError));
      return;
    }
    if (!(await advance())) {
      setError("Registration could not continue. Please try again.");
    }
  }

  async function onOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: verifyError } = await signUp.verifications.verifyEmailCode(
      { code: code.trim() }
    );
    if (verifyError) {
      setError(clerkErrorMessage(verifyError));
      return;
    }
    if (!(await advance())) {
      setError("Verification could not be completed. Please try again.");
    }
  }

  async function onResend() {
    setError(null);
    const { error: sendError } = await signUp.verifications.sendEmailCode();
    if (sendError) setError(clerkErrorMessage(sendError));
  }

  async function onGoogle() {
    setError(null);
    const { error: ssoError } = await signUp.sso({
      strategy: "oauth_google",
      redirectUrl: "/verify-otp",
      redirectCallbackUrl: "/sso-callback",
    });
    if (ssoError) setError(clerkErrorMessage(ssoError));
  }

  if (step === "otp") {
    return (
      <AuthCard
        title="Verify your email"
        subtitle={`We sent a one-time code to ${email || signUp.emailAddress || "your email"}. Enter it to finish registration.`}
      >
        <AuthError message={error} />
        <form onSubmit={onOtpSubmit}>
          <AuthField
            label="One-time code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Enter code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            error={errors.fields.code?.message}
            required
          />
          <AuthSubmit busy={busy}>Verify and create account</AuthSubmit>
        </form>
        <button
          type="button"
          onClick={onResend}
          disabled={busy}
          className="mt-4 w-full text-center text-sm font-medium text-gov-green hover:text-gov-green-dark disabled:opacity-60"
        >
          Resend code
        </button>
      </AuthCard>
    );
  }

  if (step === "missing-password") {
    return (
      <AuthCard
        title="Set your password"
        subtitle="Your account was started earlier and still needs a password. Set one to finish registration — you will use it with an email OTP code at every login."
      >
        <AuthError message={error} />
        <form onSubmit={onMissingPasswordSubmit}>
          <AuthField
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password (at least 15 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.fields.password?.message}
            required
          />
          <div id="clerk-captcha" />
          <AuthSubmit busy={busy}>Set password and continue</AuthSubmit>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Register as a citizen with email and password, then verify with an OTP code."
      footer={
        <>
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="font-semibold text-gov-green hover:text-gov-green-dark"
          >
            Sign in
          </Link>
        </>
      }
    >
      <GoogleButton onClick={onGoogle} busy={busy} />
      <AuthError message={error} />
      <form onSubmit={onFormSubmit}>
        <AuthField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.fields.emailAddress?.message}
          required
        />
        <AuthField
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a password (at least 15 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.fields.password?.message}
          required
        />
        <div id="clerk-captcha" />
        <AuthSubmit busy={busy}>Continue</AuthSubmit>
      </form>
    </AuthCard>
  );
}
