"use client";

import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { PortalHeader } from "@/components/layout/portal-header";
import { useAppAuth } from "@/components/auth/app-auth-provider";

export default function SignUpPage() {
  const { isClerkActive, signInDemo } = useAppAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        <p className="mb-4 text-center text-sm text-slate-600">Citizen registration with email OTP. Mukhbir and Police Officer accounts are issued by the higher authority.</p>
        {isClerkActive ? (
          <Suspense
            fallback={
              <div className="text-sm text-slate-600">Loading sign-up...</div>
            }
          >
            <SignUp
              path="/sign-up"
              routing="path"
              signInUrl="/sign-in"
              fallbackRedirectUrl="/onboarding"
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
              className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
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
        <p className="mt-5 text-center text-sm text-slate-500">
          Mukhbir or Police Officer?{" "}
          <Link href="/staff-login" className="font-medium text-teal-800 underline hover:text-teal-900">
            Staff login with assigned credentials
          </Link>
        </p>
      </main>
    </div>
  );
}
