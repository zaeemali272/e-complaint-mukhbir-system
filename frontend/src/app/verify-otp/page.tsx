"use client";

import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import { VerifyOtp } from "@/components/auth/verify-otp";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { AuthCardSkeleton } from "@/components/auth/clerk-appearance";

export default function VerifyOtpPage() {
  const { isClerkActive } = useAppAuth();
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader hideAuthActions />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        <p className="mb-4 text-center text-sm text-slate-600">
          Two-step login: password first, then an OTP code sent to your
          email — every session, for citizens and assigned staff alike.
        </p>
        {isClerkActive ? (
          <VerifyOtp />
        ) : (
          <AuthCardSkeleton label="OTP verification needs Clerk keys..." />
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
