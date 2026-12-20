"use client";

import Link from "next/link";
import { AppUserButton, useAppAuth } from "@/components/auth/app-auth-provider";
import { staffLogout } from "@/lib/api";
import { useRouter } from "next/navigation";
import type { UserRole } from "@/types/user";

interface PortalHeaderProps {
  role?: UserRole;
  areaName?: string;
  /** Set when signed in with staff credentials (shows staff sign-out). */
  staffName?: string;
}

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  Complainant: "border-teal-200 bg-teal-50 text-teal-800",
  Mukhbir: "border-amber-200 bg-amber-50 text-amber-900",
  PoliceOfficer: "border-blue-200 bg-blue-50 text-blue-800",
};

const ROLE_LABELS: Record<UserRole, string> = {
  Complainant: "Complainant",
  Mukhbir: "Area Mukhbir",
  PoliceOfficer: "Police Officer",
};

export function PortalHeader({ role, areaName, staffName }: PortalHeaderProps) {
  const { isSignedIn, isClerkActive } = useAppAuth();
  const router = useRouter();

  async function handleStaffLogout() {
    await staffLogout();
    router.replace("/staff-login");
    router.refresh();
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      {!isClerkActive && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900">
          Clerk keys are not configured in <code className="font-mono">.env.local</code>. Running in Local Demo Mode so you can test Stage 1 end-to-end.
        </div>
      )}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold tracking-tight text-white"
              aria-hidden="true"
            >
              EC
            </span>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
                E-Complaint &amp; Mukhbir Portal
              </span>
              <span className="block text-xs text-slate-500">
                Pre-FIR Verification &amp; Station Intake
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Portal navigation" className="flex items-center gap-3">
          {role && (
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${ROLE_BADGE_STYLES[role]}`}
            >
              {ROLE_LABELS[role]}
            </span>
          )}
          {areaName && (
            <span className="hidden md:inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              Precinct: {areaName}
            </span>
          )}

          {staffName ? (
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-sm font-medium text-slate-700">
                {staffName}
              </span>
              <button
                type="button"
                onClick={() => void handleStaffLogout()}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                Sign Out
              </button>
            </div>
          ) : isSignedIn ? (
            <AppUserButton />
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/sign-in"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                Sign In
              </Link>
              <Link
                href="/sign-up"
                className="inline-flex min-h-[44px] items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                Register
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
