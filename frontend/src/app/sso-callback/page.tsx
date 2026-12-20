"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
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
        <AuthCardSkeleton label="Completing sign-in..." />
      </main>
      <PortalFooter />
    </div>
  );
}
