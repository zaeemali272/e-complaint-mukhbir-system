"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PortalHeader } from "@/components/layout/portal-header";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { getCurrentUser } from "@/lib/api";

export default function AuthCheckPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn, userId, getToken } = useAppAuth();
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      router.replace("/sign-in");
      return;
    }

    let cancelled = false;

    async function verifyProfile() {
      const token = await getToken();
      const result = await getCurrentUser(token, userId);

      if (cancelled) return;

      if (result.error) {
        setError(result.error);
        setChecking(false);
        return;
      }

      if (result.data) {
        router.replace("/dashboard");
        return;
      }

      router.replace("/onboarding");
    }

    void verifyProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, getToken, router, retryCount]);

  const handleRetry = () => {
    setError(null);
    setChecking(true);
    setRetryCount((c) => c + 1);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12">
        <div
          className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs"
          role="status"
          aria-live="polite"
        >
          {checking && !error ? (
            <>
              <div
                className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-teal-700"
                aria-hidden="true"
              />
              <h1 className="mt-5 text-lg font-bold text-slate-900">
                Verifying Account Profile
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Checking <code className="font-mono text-xs">GET /api/users/me</code>{" "}
                for your synced profile in{" "}
                <code className="font-mono text-xs">dbo.Users</code>.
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
                onClick={handleRetry}
                className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                Retry Verification
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
