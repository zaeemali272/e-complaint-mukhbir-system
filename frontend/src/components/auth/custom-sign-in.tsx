"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSignIn } from "@clerk/nextjs";
import {
  AuthCard,
  AuthError,
  AuthField,
  AuthSubmit,
  GoogleButton,
  clerkErrorMessage,
  withAuthTimeout,
  CaptchaSlot,
} from "@/components/auth/auth-ui";
import { getLastEmail, saveLastEmail } from "@/lib/browser-session";
import { markOtpVerified } from "@/lib/otp-gate";

/**
 * Custom Clerk sign-in: email (prefilled from cache) + password first,
 * then email OTP on /verify-otp (Clerk session reverification) before
 * the dashboard opens. Google kept for formality; it also lands on the
 * OTP step. If Clerk itself demands a second factor / device-trust
 * check and email code is offered, it is completed inline here and
 * counts as the OTP step.
 */
export function CustomSignIn() {
  const { signIn, errors } = useSignIn();
  const router = useRouter();
  const [emailInput, setEmailInput] = React.useState<string | null>(null);
  const lastEmail = React.useSyncExternalStore(
    () => () => {},
    () => getLastEmail(),
    () => ""
  );
  const email = emailInput ?? lastEmail;
  const setEmail = setEmailInput;
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [step, setStep] = React.useState<"password" | "otp">("password");
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const busy = submitting; // not fetchStatus: can wedge after failed protect check
  const [captchaKey, setCaptchaKey] = React.useState(0);

  async function finish(otpAlreadyDone: boolean) {
    let finalizeError;
    try { ({ error: finalizeError } = await signIn.finalize()); }
    catch (err) { setError(clerkErrorMessage(err)); return; }
    if (finalizeError) {
      setError(clerkErrorMessage(finalizeError));
      return;
    }
    if (otpAlreadyDone) {
      markOtpVerified(signIn.createdSessionId);
      router.replace("/auth-check");
    } else {
      router.replace("/verify-otp");
    }
  }

  async function onPasswordSubmitInner(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    saveLastEmail(email.trim());
    const { error: pwError } = await signIn.password({
      emailAddress: email.trim(),
      password,
    });
    if (pwError) {
      setCaptchaKey((k) => k + 1);
      setError(clerkErrorMessage(pwError));
      return;
    }
    if (signIn.status === "complete") {
      await finish(false);
      return;
    }
    if (
      signIn.status === "needs_second_factor" ||
      signIn.status === "needs_client_trust"
    ) {
      const emailFactor = signIn.supportedSecondFactors?.find(
        (f) => f.strategy === "email_code"
      );
      if (emailFactor) {
        const { error: sendError } = await signIn.mfa.sendEmailCode();
        if (sendError) {
          setError(clerkErrorMessage(sendError));
          return;
        }
        setStep("otp");
        return;
      }
      setError(
        "This account needs an extra verification step that is not available here. Please contact the higher authority."
      );
      return;
    }
    if (signIn.status === "needs_new_password") {
      setError(
        "Your password must be reset. Use “Forgot password?” below to set a new one with an email code."
      );
      return;
    }
    setError("Sign-in could not be completed. Please try again.");
  }

  async function onOtpSubmitInner(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error: verifyError } = await signIn.mfa.verifyEmailCode({
      code: code.trim(),
    });
    if (verifyError) {
      setError(clerkErrorMessage(verifyError));
      return;
    }
    if (signIn.status === "complete") {
      await finish(true);
      return;
    }
    setError("Verification could not be completed. Please try again.");
  }

  async function onResendInner() {
    setError(null);
    const { error: sendError } = await signIn.mfa.sendEmailCode();
    if (sendError) { setError(clerkErrorMessage(sendError)); return false; }
    return true;
  }

  async function onGoogleInner() {
    setError(null);
    const { error: ssoError } = await signIn.sso({
      strategy: "oauth_google",
      redirectUrl: "/verify-otp",
      redirectCallbackUrl: "/sso-callback",
    });
    if (ssoError) setError(clerkErrorMessage(ssoError));
  }

  async function onForgotPasswordInner() {
    setError(null);
    if (!email.trim()) {
      setError("Enter your email first, then tap Forgot password.");
      return;
    }
    const { error: createError } = await signIn.create({
      identifier: email.trim(),
    });
    if (createError) {
      setError(clerkErrorMessage(createError));
      return;
    }
    const { error: sendError } =
      await signIn.resetPasswordEmailCode.sendCode();
    if (sendError) {
      setError(clerkErrorMessage(sendError));
      return;
    }
    router.push("/reset-password");
  }

  const wrap = (fn: (e: React.FormEvent) => Promise<void>) => async (e: React.FormEvent) => {
    setSubmitting(true);
    try { await withAuthTimeout(fn(e), 25000); } catch (err) { setCaptchaKey((k) => k + 1); setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); }
  };
  const onPasswordSubmit = wrap(onPasswordSubmitInner);
  const onOtpSubmit = wrap(onOtpSubmitInner);
  const onResend = async () => { setSubmitting(true); setNotice(null);
    try { if (await withAuthTimeout(onResendInner())) setNotice("A new code was sent to your email."); }
    catch (err) { setError(clerkErrorMessage(err)); } finally { setSubmitting(false); } };
  const onGoogle = async () => { setSubmitting(true);
    try { await withAuthTimeout(onGoogleInner(), 25000); } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); } };
  const onForgotPassword = async () => { setSubmitting(true);
    try { await withAuthTimeout(onForgotPasswordInner(), 25000); } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); } };

  if (step === "otp") {
    return (
      <AuthCard
        title="Enter OTP code"
        subtitle={`Password accepted. We sent a one-time code to ${email}. Enter it to finish signing in.`}
      >
        <AuthError message={error} />
        {notice ? <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-800">{notice}</p> : null}
        <form onSubmit={onOtpSubmit}>
          <AuthField
            label="One-time code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="Enter code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <AuthSubmit busy={busy}>Verify and sign in</AuthSubmit>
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

  return (
    <AuthCard
      title="Sign in"
      subtitle="Enter your password, then verify with an OTP code sent to your email."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href="/sign-up"
            className="font-semibold text-gov-green hover:text-gov-green-dark"
          >
            Sign up
          </Link>
        </>
      }
    >
      <GoogleButton onClick={onGoogle} busy={busy} />
      <AuthError message={error} />
      <form onSubmit={onPasswordSubmit}>
        <AuthField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.fields.identifier?.message}
          required
        />
        <AuthField
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.fields.password?.message}
          required
        />
        <CaptchaSlot remountKey={captchaKey} />
        <AuthSubmit busy={busy}>Continue</AuthSubmit>
      </form>
      <button
        type="button"
        onClick={onForgotPassword}
        disabled={busy}
        className="mt-4 w-full text-center text-sm font-medium text-gov-green hover:text-gov-green-dark disabled:opacity-60"
      >
        Forgot password?
      </button>
    </AuthCard>
  );
}
