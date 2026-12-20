"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import React from "react";
import Link from "next/link";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import { AuthCardSkeleton } from "@/components/auth/clerk-appearance";
import { useAppAuth } from "@/components/auth/app-auth-provider";

/**
 * Google SSO return point for the custom auth flows. Clerk completes
 * the sign-in/sign-up here; new accounts missing a password are sent
 * to /sign-up, which renders the set-password step, and completed
 * sessions continue to the email OTP step (/verify-otp).
 */
export default function SsoCallbackPage() {
  const router = useRouter();
  const { isClerkActive } = useAppAuth();
  const [timedOut, setTimedOut] = React.useState(false);
  React.useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 20000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader hideAuthActions />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        {isClerkActive ? (
          <HandleSSOCallback
          navigateToApp={() => router.replace("/verify-otp")}
          navigateToSignIn={() => router.replace("/sign-in")}
            navigateToSignUp={() => router.replace("/sign-up")}
          />
        ) : null}
        {timedOut ? (
          <div className="w-full max-w-[400px] rounded-xl border border-red-200 bg-red-50 p-6 text-center">
            <p role="alert" className="text-sm text-red-800">Google sign-in is taking too long or could not be completed.</p>
            <p className="mt-3 text-sm"><Link href="/sign-in" className="font-semibold text-gov-green">Back to sign in</Link>{" · "}<Link href="/sign-up" className="font-semibold text-gov-green">Sign up</Link></p>
          </div>
        ) : (
          <AuthCardSkeleton label="Completing sign-in..." />
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
