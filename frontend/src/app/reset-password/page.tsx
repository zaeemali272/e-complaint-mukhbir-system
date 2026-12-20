"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSignIn } from "@clerk/nextjs";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import {
  AuthCard,
  AuthError,
  AuthField,
  AuthSubmit,
  clerkErrorMessage,
  withAuthTimeout,
} from "@/components/auth/auth-ui";
import { getLastEmail } from "@/lib/browser-session";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { AuthCardSkeleton } from "@/components/auth/clerk-appearance";

/**
 * Forgot password: email OTP code (sent from /sign-in) + new password,
 * via Clerk resetPasswordEmailCode. After reset the user signs in
 * normally: password first, then OTP.
 */
function ResetPasswordForm() {
  const { signIn } = useSignIn();
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const busy = submitting;
  const email = getLastEmail();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setNotice(null);
    if (password.length < 15) {
      setError(`New password must be at least 15 characters (you entered ${password.length}).`);
      return;
    }
    setSubmitting(true);
    try {
      const { error: verifyError } =
        await withAuthTimeout(signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() }));
      if (verifyError) { setError(clerkErrorMessage(verifyError)); return; }
      const { error: submitError } =
        await withAuthTimeout(signIn.resetPasswordEmailCode.submitPassword({
          password,
          signOutOfOtherSessions: true,
        }));
      if (submitError) { setError(clerkErrorMessage(submitError)); return; }
      setDone(true);
    } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); }
  }

  async function onResend() {
    setError(null); setNotice(null); setSubmitting(true);
    try {
      const { error: sendError } = await withAuthTimeout(signIn.resetPasswordEmailCode.sendCode());
      if (sendError) setError(clerkErrorMessage(sendError));
      else setNotice("A new code was sent to your email.");
    } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setSubmitting(false); }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader hideAuthActions />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        {done ? (
          <AuthCard
            title="Password reset"
            subtitle="Your new password is set. Sign in with your password, then verify with the OTP code sent to your email."
          >
            <button
              type="button"
              onClick={() => router.replace("/sign-in")}
              className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-gov-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-navy-dark"
            >
              Go to sign in
            </button>
          </AuthCard>
        ) : (
          <AuthCard
            title="Reset password"
            subtitle={`Enter the OTP code sent to ${email || "your email"} and choose a new password.`}
            footer={
              <Link
                href="/sign-in"
                className="font-semibold text-gov-green hover:text-gov-green-dark"
              >
                Back to sign in
              </Link>
            }
          >
            <AuthError message={error} />
            {notice ? <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-800">{notice}</p> : null}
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
              <AuthField
                label="New password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 15 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <AuthSubmit busy={busy}>Reset password</AuthSubmit>
            </form>
            <button type="button" onClick={onResend} disabled={busy} className="mt-4 w-full text-center text-sm font-medium text-gov-green hover:text-gov-green-dark disabled:opacity-60">
              Resend code
            </button>
          </AuthCard>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}

export default function ResetPasswordPage() {
  const { isClerkActive } = useAppAuth();
  if (!isClerkActive) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <PortalHeader hideAuthActions />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
          <AuthCardSkeleton label="Password reset needs Clerk keys..." />
        </main>
        <PortalFooter />
      </div>
    );
  }
  return <ResetPasswordForm />;
}
