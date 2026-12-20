"use client";

import { Suspense, useEffect } from "react";
import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import {
  AuthCardSkeleton,
  clerkAppearance,
} from "@/components/auth/clerk-appearance";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { markAuthFlowStarted } from "@/lib/browser-session";

export default function SignUpPage() {
  const { isLoaded, isSignedIn, isClerkActive, signInDemo } = useAppAuth();

  useEffect(() => {
    if (isLoaded && !isSignedIn) markAuthFlowStarted();
  }, [isLoaded, isSignedIn]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader hideAuthActions />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        <p className="mb-4 text-center text-sm text-slate-600">Citizen registration: verify your email with an OTP code and set a password. Mukhbir and Police Officer accounts are issued by the higher authority — no staff sign-up.</p>
        {isClerkActive ? (
          <Suspense
            fallback={<AuthCardSkeleton label="Loading sign-up..." />}
          >
            <SignUp
              path="/sign-up"
              routing="path"
              signInUrl="/sign-in"
              fallbackRedirectUrl="/auth-check"
              appearance={clerkAppearance}
            />
          </Suspense>
        ) : (
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <h1 className="text-xl font-bold text-slate-900">
              Create Account (Demo Mode)
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Clerk environment keys are not configured in{" "}
              <code className="font-mono text-xs">.env.local</code> yet. Start a
              local demo session to proceed directly to Stage 1 Role-Based
              Onboarding.
            </p>
            <button
              type="button"
              onClick={signInDemo}
              className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-gov-green px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
            >
              Start Demo Registration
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
          — the OTP code will be sent to that email. Staff accounts are
          issued by the higher authority and cannot be registered online.
        </p>
      </main>
      <PortalFooter />
    </div>
  );
}
