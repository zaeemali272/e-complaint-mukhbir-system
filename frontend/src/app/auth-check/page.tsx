"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import { getMyProfile } from "@/lib/api";

/**
 * After Clerk OTP sign-in: existing citizen profile -> dashboard,
 * no profile yet -> citizen onboarding, no session -> sign-in.
 * Staff sessions skip this and land on the dashboard directly.
 */
export default function AuthCheckPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function verifyProfile() {
      const result = await getMyProfile();
      if (cancelled) return;
      if (result.data) {
        router.replace("/dashboard");
        return;
      }
      if (result.status === 404) {
        router.replace("/onboarding");
        return;
      }
      if (result.status === 401) {
        router.replace("/sign-in");
        return;
      }
      setError(result.error ?? "Unable to verify your profile.");
    }
    void verifyProfile();
    return () => {
      cancelled = true;
    };
  }, [router, retryCount]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12">
        <div
          className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs"
          role="status"
          aria-live="polite"
        >
          {!error ? (
            <>
              <div
                className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-gov-green"
                aria-hidden="true"
              />
              <h1 className="mt-5 text-lg font-bold text-slate-900">
                Verifying Account Profile
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Checking your profile before opening the dashboard.
              </p>
            </>
          ) : (
            <div role="alert">
              <h1 className="text-lg font-bold text-red-700">
                Unable to Verify Profile
              </h1>
              <p className="mt-2 text-sm text-slate-600">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setRetryCount((c) => c + 1);
                }}
                className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gov-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
              >
                Retry Verification
              </button>
            </div>
          )}
        </div>
      </main>
      <PortalFooter />
    </div>
  );
}
