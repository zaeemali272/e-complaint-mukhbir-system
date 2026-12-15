"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PortalHeader } from "@/components/layout/portal-header";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { getCurrentUser } from "@/lib/api";
import { clearDemoProfile } from "@/lib/mock-data";
import type { UserProfile, UserRole } from "@/types/user";

interface DashboardModuleCard {
  title: string;
  stage: string;
  description: string;
  endpoint: string;
}

const ROLE_MODULES: Record<UserRole, DashboardModuleCard[]> = {
  Complainant: [
    {
      title: "Guided Chat Complaint Intake",
      stage: "Stage 2 (Upcoming)",
      description:
        "Report an incident through the conversational intake flow with area/landmark detection, crime category selection, and evidence upload.",
      endpoint: "POST /api/complaints",
    },
    {
      title: "My Complaints & Live Tracking",
      stage: "Stage 5 (Upcoming)",
      description:
        "Track complaint status from Pending to Mukhbir Verified, view official FIR numbers, station instructions, and scheduled visit times.",
      endpoint: "GET /api/complaints/my",
    },
  ],
  Mukhbir: [
    {
      title: "Area-Filtered Verification Queue",
      stage: "Stage 3 (Upcoming)",
      description:
        "Review pending complaints filed in your assigned precinct, inspect landmarks and evidence, and submit Verify or Reject remarks.",
      endpoint: "GET /api/mukhbir/complaints",
    },
    {
      title: "Verification Decision History",
      stage: "Stage 3 (Upcoming)",
      description:
        "Audit log of complaints you verified or flagged within your assigned residential area.",
      endpoint: "POST /api/complaints/{id}/verify",
    },
  ],
  PoliceOfficer: [
    {
      title: "Verified Complaints & FIR Registration",
      stage: "Stage 4 (Upcoming)",
      description:
        "Review Mukhbir-verified complaints in your station precinct, generate official FIR numbers, and issue station instructions.",
      endpoint: "POST /api/complaints/{id}/fir",
    },
    {
      title: "Station Visit Scheduling & Reminders",
      stage: "Stage 4 (Upcoming)",
      description:
        "Schedule inquiry dates and biometric verification appointments with automated CaseReminders tracking.",
      endpoint: "POST /api/firs/{firId}/schedule",
    },
  ],
};

export default function DashboardPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn, userId, getToken, isClerkActive } = useAppAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn || !userId) {
      router.replace("/sign-in");
      return;
    }

    let cancelled = false;

    async function fetchProfile() {
      const token = await getToken();
      const result = await getCurrentUser(token, userId);

      if (cancelled) return;

      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      if (!result.data) {
        router.replace("/onboarding");
        return;
      }

      setProfile(result.data);
      setIsDemo(Boolean(result.isDemo));
      setLoading(false);
    }

    void fetchProfile();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, getToken, router, retryCount]);

  const handleRetry = () => {
    setError(null);
    setLoading(true);
    setRetryCount((c) => c + 1);
  };

  const handleResetDemoOnboarding = () => {
    clearDemoProfile();
    router.replace("/onboarding");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <PortalHeader />
        <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-12">
          <div
            className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center"
            role="status"
          >
            <div
              className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-teal-700"
              aria-hidden="true"
            />
            <p className="mt-4 text-sm font-medium text-slate-700">
              Loading your role dashboard...
            </p>
          </div>
        </main>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <PortalHeader />
        <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-12">
          <div
            role="alert"
            className="w-full rounded-2xl border border-red-200 bg-white p-8 text-center"
          >
            <h1 className="text-lg font-bold text-red-700">
              Could Not Load Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {error ?? "Profile data is unavailable."}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  const modules = ROLE_MODULES[profile.role];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader role={profile.role} areaName={profile.areaName} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                Stage 1 Complete: Synced Profile
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Welcome, {profile.fullName}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Authenticated via Clerk and mapped to{" "}
                <code className="font-mono text-xs text-slate-800">
                  dbo.Users
                </code>{" "}
                (User ID: <span className="font-mono">{profile.userId}</span>)
              </p>
            </div>

            {(!isClerkActive || isDemo) && (
              <button
                type="button"
                onClick={handleResetDemoOnboarding}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                Switch Demo Role (Re-onboard)
              </button>
            )}
          </div>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Role</dt>
              <dd className="mt-1 text-sm font-bold text-slate-900">
                {profile.role}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">CNIC</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-slate-900">
                {profile.cnic}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Phone</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-slate-900">
                {profile.phone}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Assigned Precinct
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {profile.areaName}
                {profile.stationName ? (
                  <span className="block text-xs font-normal text-slate-600">
                    {profile.stationName}
                  </span>
                ) : null}
              </dd>
            </div>

            {profile.role === "PoliceOfficer" && (
              <>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                  <dt className="text-xs font-medium text-blue-800">
                    Badge Number
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-blue-950">
                    {profile.badgeNumber ?? "Not Set"}
                  </dd>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                  <dt className="text-xs font-medium text-blue-800">
                    Official Rank
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-blue-950">
                    {profile.rank ?? "Not Set"}
                  </dd>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 sm:col-span-2">
                  <dt className="text-xs font-medium text-blue-800">
                    Station Assignment (dbo.PoliceOfficers)
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-blue-950">
                    {profile.stationName ?? profile.areaName}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </section>

        <section aria-labelledby="workspace-heading" className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="workspace-heading"
              className="text-lg font-bold text-slate-900"
            >
              {profile.role} Workspace Modules
            </h2>
            <p className="text-xs text-slate-500">
              Only Stage 1 is enabled in this build; Stages 2 to 5 are queued
              next.
            </p>
          </div>

          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {modules.map((mod) => (
              <article
                key={mod.title}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {mod.stage}
                    </span>
                    <code className="font-mono text-xs text-slate-500">
                      {mod.endpoint}
                    </code>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    {mod.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {mod.description}
                  </p>
                </div>
                <div className="mt-5 border-t border-slate-100 pt-4 text-xs font-medium text-slate-500">
                  Module scheduled for upcoming stage implementation.
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
