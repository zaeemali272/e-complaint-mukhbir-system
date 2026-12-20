"use client";

import React from "react";

/** Shared gov-themed card/fields for the custom Clerk auth flows. */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="w-full max-w-[400px] rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <h1 className="text-center text-xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-center text-sm text-slate-600">{subtitle}</p>
      <div className="mt-6">{children}</div>
      {footer ? (
        <div className="mt-6 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
          {footer}
        </div>
      ) : null}
      <p className="mt-4 text-center text-xs text-slate-400">
        Secured by Clerk
      </p>
    </div>
  );
}

export function AuthField({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | null;
}) {
  const id = React.useId();
  return (
    <div className="mb-4">
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>
      <input
        id={id}
        {...props}
        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-gov-navy focus:ring-2 focus:ring-gov-navy/20 disabled:bg-slate-50"
      />
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
    >
      {message}
    </p>
  );
}

export function AuthSubmit({
  busy,
  children,
}: {
  busy: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-gov-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy ? "Please wait..." : children}
    </button>
  );
}

export function GoogleButton({
  onClick,
  busy,
}: {
  onClick: () => void;
  busy: boolean;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green disabled:cursor-not-allowed disabled:opacity-60"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
        </svg>
        Continue with Google
      </button>
      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs text-slate-400">or</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
    </>
  );
}

/** Human message from a Clerk error object (future-API { error } shape). */
export function clerkErrorMessage(error: unknown): string {
  if (!error) return "Something went wrong. Please try again.";
  const e = error as {
    message?: string;
    longMessage?: string;
    errors?: Array<{ message?: string; longMessage?: string }>;
  };
  return (
    e.errors?.[0]?.longMessage ||
    e.errors?.[0]?.message ||
    e.longMessage ||
    e.message ||
    "Something went wrong. Please try again."
  );
}

/** Clerk calls (incl. captcha/protect check) can hang after a failed
 * attempt, leaving the button on "Please wait..." forever. Race every
 * auth call against a timeout so failure is visible and retryable. */
export function withAuthTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              "This is taking too long. Check your connection and tap the button again to retry."
            )
          ),
        ms
      )
    ),
  ]);
}

/** Clerk captcha/protect widget mount point. Remount (via key change)
 * after a failed attempt so a fresh token is issued on retry instead
 * of reusing a consumed/failed one. */
export function CaptchaSlot({ remountKey }: { remountKey: number }) {
  return <div key={remountKey} id="clerk-captcha" />;
}
