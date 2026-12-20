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
  withAuthTimeout,
  CaptchaSlot,
} from "@/components/auth/auth-ui";
import {
  clearLastEmail,
  markAuthFlowStarted,
  saveLastEmail,
} from "@/lib/browser-session";
import { clearOtpVerified, markOtpVerified } from "@/lib/otp-gate";

type Step = "form" | "otp" | "missing-password" | "missing-fields";
const MIN_PASSWORD = 15;

/**
 * Custom Clerk citizen registration: email + password, then email OTP
 * verification. Also completes half-created accounts (started before
 * password was required, or via Google/email-code): when Clerk reports
 * missing_requirements with password missing, a password field is shown
 * and signUp.update({ password }) finishes the account instead of the
 * old dead-end "Fill in missing fields" screen.
 */
export function CustomSignUp() {
  const { signUp, errors } = useSignUp();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [step, setStep] = React.useState<Step>("form");
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [legalAccepted, setLegalAccepted] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  // Local submitting only: Clerk fetchStatus can stay "fetching" after a
  // failed captcha/protect check, wedging the button on retry.
  const busy = submitting;
  const [captchaKey, setCaptchaKey] = React.useState(0);
  const refreshCaptcha = () => setCaptchaKey((k) => k + 1);
  const resumedRef = React.useRef(false);
  const passwordLoopRef = React.useRef(0);
  const recreateTriedRef = React.useRef(false);
  const pendingEmail = email.trim() || signUp.emailAddress || "";

  /** Escape a half-finished registration: abandon the Clerk sign-up
   * attempt (reset clears local Clerk state), clear local flags, and
   * return to a fresh sign-up form. */
  async function onStartOver() {
    setError(null); setNotice(null); setSubmitting(true);
    try {
      const { error: resetError } = await withAuthTimeout(signUp.reset());
      if (resetError) { setError(clerkErrorMessage(resetError)); return; }
    } catch (err) {
      setError(clerkErrorMessage(err));
      return;
    } finally { setSubmitting(false); }
    clearLastEmail();
    clearOtpVerified();
    markAuthFlowStarted();
    resumedRef.current = false;
    passwordLoopRef.current = 0;
    recreateTriedRef.current = false;
    setEmail(""); setPassword(""); setCode("");
    setFirstName(""); setLastName(""); setLegalAccepted(false);
    setStep("form");
    setNotice("Previous registration discarded. Start again with any email.");
  }

  const startOverButton = (
    <button
      type="button"
      onClick={onStartOver}
      disabled={busy}
      className="mt-4 w-full text-center text-sm font-medium text-slate-600 underline hover:text-slate-900 disabled:opacity-60"
    >
      Use a different email / Start over
    </button>
  );

  const finish = React.useCallback(async () => {
    let finalizeError;
    try { ({ error: finalizeError } = await withAuthTimeout(signUp.finalize())); }
    catch (err) { setError(clerkErrorMessage(err)); return; }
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
    if (signUp.status === "abandoned") {
      setError(
        "This registration attempt expired. Please start again below."
      );
      setStep("form");
      return true;
    }
    // Only Clerk explicitly listing "password" as missing routes back to
    // the password step. The old fallback (missing_requirements &&
    // !hasPassword) looped forever: after update({password}) succeeds,
    // status stays missing_requirements while email is unverified and
    // hasPassword can still read false, so advance() returned to
    // Set-your-password before ever reaching the OTP branch below.
    if (signUp.missingFields?.includes("password")) {
      setStep("missing-password");
      return true;
    }
    if (
      signUp.missingFields?.some((f) =>
        ["first_name", "last_name", "legal_accepted"].includes(f)
      )
    ) {
      setStep("missing-fields");
      return true;
    }
    if (signUp.unverifiedFields?.includes("email_address")) {
      const { error: sendError } = await withAuthTimeout(signUp.verifications.sendEmailCode());
      if (sendError) {
        setError(clerkErrorMessage(sendError));
        return true;
      }
      setStep("otp");
      return true;
    }
    if (signUp.status === "missing_requirements") {
      // Nothing actionable listed: surface state instead of looping.
      setError(
        `Registration is incomplete (status: ${signUp.status}, missing: ${signUp.missingFields?.join(", ") || "none"}, unverified: ${signUp.unverifiedFields?.join(", ") || "none"}). Use Start over below to register again.`
      );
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

  function passwordTooShort(): boolean {
    if (password.length >= MIN_PASSWORD) return false;
    setError(
      `Password must be at least ${MIN_PASSWORD} characters (you entered ${password.length}).`
    );
    return true;
  }

  async function onFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setNotice(null);
    if (passwordTooShort()) return;
    saveLastEmail(email.trim());
    setSubmitting(true);
    try {
      const { error: createError } = await withAuthTimeout(signUp.password({
        emailAddress: email.trim(),
        password,
      }));
      if (createError) {
        refreshCaptcha();
        if (await advance()) return;
        setError(clerkErrorMessage(createError));
        return;
      }
      if (!(await advance())) {
        setError("Registration could not continue. Please try again.");
      }
    } catch (err) {
      refreshCaptcha();
      setError(clerkErrorMessage(err));
    } finally { setSubmitting(false); }
  }

  async function onMissingPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setNotice(null);
    if (passwordTooShort()) return;
    setSubmitting(true);
    try {
      const { error: updateError } = await withAuthTimeout(signUp.update({ password }));
      if (updateError) {
        refreshCaptcha();
        setError(clerkErrorMessage(updateError));
        return;
      }
      // Snapshot may lag the update; give Clerk state a moment to settle
      // before deciding password is still missing.
      for (let i = 0; i < 10 && signUp.missingFields?.includes("password") && !signUp.hasPassword; i++) {
        await new Promise((r) => setTimeout(r, 200));
      }
      if (signUp.missingFields?.includes("password") && !signUp.hasPassword) {
        // Update did not take (stale attempt/captcha): recreate the
        // attempt once with email + password, then advance from there.
        if (!recreateTriedRef.current && pendingEmail) {
          recreateTriedRef.current = true;
          const { error: createError } = await withAuthTimeout(
            signUp.create({ emailAddress: pendingEmail, password })
          );
          if (createError) {
            refreshCaptcha();
            setError(clerkErrorMessage(createError));
            return;
          }
        } else {
          passwordLoopRef.current += 1;
          refreshCaptcha();
          setError(
            `Password still not accepted by Clerk (status: ${signUp.status}, missing: ${signUp.missingFields?.join(", ") || "none"}). Please use Start over below and register again.`
          );
          return;
        }
      }
      passwordLoopRef.current = 0;
      if (!(await advance())) {
        setError(
          `Registration could not continue (status: ${signUp.status}, missing: ${signUp.missingFields?.join(", ") || "none"}, unverified: ${signUp.unverifiedFields?.join(", ") || "none"}). Please use Start over below.`
        );
      }
    } catch (err) {
      refreshCaptcha();
      setError(clerkErrorMessage(err));
    } finally { setSubmitting(false); }
  }

  async function onMissingFieldsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setNotice(null);
    setSubmitting(true);
    try {
      const { error: updateError } = await withAuthTimeout(signUp.update({
        ...(signUp.missingFields?.includes("first_name") ? { firstName: firstName.trim() } : {}),
        ...(signUp.missingFields?.includes("last_name") ? { lastName: lastName.trim() } : {}),
        ...(signUp.missingFields?.includes("legal_accepted") ? { legalAccepted } : {}),
      }));
      if (updateError) { setError(clerkErrorMessage(updateError)); return; }
      if (!(await advance())) setError("Registration could not continue. Please try again.");
    } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); }
  }

  async function onOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setNotice(null);
    setSubmitting(true);
    try {
      const { error: verifyError } = await withAuthTimeout(signUp.verifications.verifyEmailCode({ code: code.trim() }));
      if (verifyError) { setError(clerkErrorMessage(verifyError)); return; }
      if (!(await advance())) setError("Verification could not be completed. Please try again.");
    } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); }
  }

  async function onResend() {
    setError(null); setNotice(null); setSubmitting(true);
    try {
      const { error: sendError } = await withAuthTimeout(signUp.verifications.sendEmailCode());
      if (sendError) setError(clerkErrorMessage(sendError));
      else setNotice("A new code was sent to your email.");
    } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); }
  }

  async function onGoogle() {
    setError(null); setNotice(null); setSubmitting(true);
    try {
      const { error: ssoError } = await withAuthTimeout(signUp.sso({
        strategy: "oauth_google",
        redirectUrl: "/verify-otp",
        redirectCallbackUrl: "/sso-callback",
      }));
      if (ssoError) setError(clerkErrorMessage(ssoError));
    } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); }
  }

  if (step === "otp") {
    return (
      <AuthCard
        title="Verify your email"
        subtitle={`We sent a one-time code to ${pendingEmail || "your email"}. Enter it to finish registration.`}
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
        {startOverButton}
      </AuthCard>
    );
  }

  if (step === "missing-password") {
    return (
      <AuthCard
        title="Set your password"
        subtitle={`Registration for ${pendingEmail || "your email"} was started earlier and still needs a password. Set one to finish — you will use it with an email OTP code at every login.`}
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
          <CaptchaSlot remountKey={captchaKey} />
          <AuthSubmit busy={busy}>Set password and continue</AuthSubmit>
        </form>
        {startOverButton}
      </AuthCard>
    );
  }

  if (step === "missing-fields") {
    return (
      <AuthCard title="Complete your registration" subtitle={`A few details are still missing to finish creating your account${pendingEmail ? ` for ${pendingEmail}` : ""}.`}>
        <AuthError message={error} />
        <form onSubmit={onMissingFieldsSubmit}>
          {signUp.missingFields?.includes("first_name") ? (
            <AuthField label="First name" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          ) : null}
          {signUp.missingFields?.includes("last_name") ? (
            <AuthField label="Last name" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          ) : null}
          {signUp.missingFields?.includes("legal_accepted") ? (
            <label className="mb-4 flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={legalAccepted} onChange={(e) => setLegalAccepted(e.target.checked)} required className="mt-0.5" />
              I accept the terms of this portal.
            </label>
          ) : null}
          <AuthSubmit busy={busy}>Continue</AuthSubmit>
        </form>
        {startOverButton}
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
      {notice ? <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-800">{notice}</p> : null}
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
        <CaptchaSlot remountKey={captchaKey} />
        <AuthSubmit busy={busy}>Continue</AuthSubmit>
      </form>
    </AuthCard>
  );
}
