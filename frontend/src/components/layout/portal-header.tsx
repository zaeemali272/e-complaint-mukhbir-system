"use client";

import Link from "next/link";
import { Phone, Siren } from "lucide-react";
import { AppUserButton, useAppAuth } from "@/components/auth/app-auth-provider";
import type { UserRole } from "@/types/user";

interface PortalHeaderProps {
  role?: UserRole;
  areaName?: string;
  /** Legacy staff-cookie session display name (no new staff logins). */
  staffName?: string;
  /** Hide Sign In / Register actions (auth pages). */
  hideAuthActions?: boolean;
}

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  Complainant: "border-emerald-200 bg-emerald-50 text-emerald-900",
  Mukhbir: "border-amber-200 bg-amber-50 text-amber-900",
  PoliceOfficer: "border-blue-200 bg-blue-50 text-blue-900",
};

const ROLE_LABELS: Record<UserRole, string> = {
  Complainant: "Complainant",
  Mukhbir: "Area Mukhbir",
  PoliceOfficer: "Police Officer",
};

/** Emblem-style shield mark (flat SVG, no imagery/gradients). */
export function PortalEmblem({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path d="M24 3l15 5v13c0 10.5-6.4 19-15 24C15.4 40 9 31.5 9 21V8z" fill="#01411c" />
      <path d="M24 7.2l11 3.7V21c0 8.2-4.7 15-11 19.2C17.7 36 13 29.2 13 21V10.9z" fill="#0b2a4a" />
      <path
        d="M17.5 24.5l4.6 4.6 8.4-9.6"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PortalHeader({
  role,
  areaName,
  staffName,
  hideAuthActions = false,
}: PortalHeaderProps) {
  const { isSignedIn, isClerkActive } = useAppAuth();

  return (
    <header className="bg-white">
      <div className="bg-gov-green text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 text-xs sm:px-6">
          <p className="font-medium tracking-wide">
            Punjab Police Model — Online FIR &amp; Complaint System
            <span className="ml-2 hidden text-emerald-100/90 sm:inline">
              (UET Lahore Lab Project)
            </span>
          </p>
          <p className="flex items-center gap-4 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Siren className="h-3.5 w-3.5" aria-hidden="true" />
              Police Emergency: 15
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              Rescue: 1122
            </span>
          </p>
        </div>
      </div>

      {!isClerkActive && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900">
          Clerk keys are not configured in <code className="font-mono">.env.local</code>. Running in Local Demo Mode so you can test the flow end-to-end.
        </div>
      )}

      <div className="border-b-2 border-gov-navy/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
          >
            <PortalEmblem />
            <span className="min-w-0">
              <span className="block truncate text-base font-bold tracking-tight text-gov-navy sm:text-lg">
                E-Complaint &amp; Mukhbir Portal
              </span>
              <span className="block text-xs font-medium text-slate-600 sm:text-[13px]">
                Online FIR Registration · Mukhbir Verification · Station Intake
              </span>
            </span>
          </Link>

          <nav aria-label="Portal navigation" className="flex flex-wrap items-center gap-2 sm:gap-3">
            {role && (
              <span className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${ROLE_BADGE_STYLES[role]}`}>
                {ROLE_LABELS[role]}
              </span>
            )}
            {areaName && (
              <span className="hidden items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 md:inline-flex">
                Precinct: {areaName}
              </span>
            )}
            {staffName ? (
              <span className="text-sm font-medium text-slate-700">{staffName}</span>
            ) : isSignedIn ? (
              <AppUserButton />
            ) : hideAuthActions ? null : (
              <>
                <Link
                  href="/sign-in"
                  className="inline-flex min-h-[44px] items-center rounded-md border border-gov-navy px-4 py-2 text-sm font-semibold text-gov-navy transition-colors hover:bg-gov-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex min-h-[44px] items-center rounded-md bg-gov-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gov-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
