"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import {
  AuthCardSkeleton,
  clerkAppearance,
} from "@/components/auth/clerk-appearance";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { getLastEmail, markAuthFlowStarted } from "@/lib/browser-session";

export default function SignInPage() {
  const { isLoaded, isSignedIn, isClerkActive, signInDemo } = useAppAuth();
  const lastEmail = useSyncExternalStore(
    () => () => {},
    () => getLastEmail(),
    () => null
  );

  useEffect(() => {
    // Credentials entered from here count for this browser session.
    // Only when signed out, so opening this page with a stale session
    // from a previous browser session still triggers re-login.
    if (isLoaded && !isSignedIn) markAuthFlowStarted();
  }, [isLoaded, isSignedIn]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader hideAuthActions />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        <p className="mb-4 text-center text-sm text-slate-600">Your email is remembered — just enter your password each session. Citizens and assigned Mukhbir / Police Officer staff use the same sign-in.</p>
        {isClerkActive ? (
          <Suspense
            fallback={<AuthCardSkeleton label="Loading sign-in..." />}
          >
            {lastEmail === null ? (
              <AuthCardSkeleton label="Loading sign-in..." />
            ) : (
              <SignIn
                path="/sign-in"
                routing="path"
                signUpUrl="/sign-up"
                fallbackRedirectUrl="/auth-check"
                appearance={clerkAppearance}
                initialValues={
                  lastEmail ? { emailAddress: lastEmail } : undefined
                }
              />
            )}
          </Suspense>
        ) : (
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <h1 className="text-xl font-bold text-slate-900">
              Sign In (Demo Mode)
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Clerk environment keys are not configured in{" "}
              <code className="font-mono text-xs">.env.local</code> yet. You can
              continue with a local demo session to test the Stage 1 onboarding
              flow, or add your Clerk keys to enable live authentication.
            </p>
            <button
              type="button"
              onClick={signInDemo}
              className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-gov-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
            >
              Continue as Demo User
            </button>
            <p className="mt-4 text-center text-xs text-slate-500">
              <Link href="/" className="underline hover:text-slate-700">
                Return to portal home
              </Link>
            </p>
          </div>
        )}
        <p className="mt-5 max-w-md text-center text-sm text-slate-600">
          Mukhbir or Police Officer? Sign in above with your{" "}
          <Link href="/staff-login" className="font-semibold text-gov-green underline hover:text-gov-green-dark">
            assigned staff email
          </Link>{" "}
          — enter your password each session. Staff accounts are issued by
          the higher authority and cannot be registered online.
        </p>
      </main>
      <PortalFooter />
    </div>
  );
}
