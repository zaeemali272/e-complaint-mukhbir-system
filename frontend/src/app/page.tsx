"use client";

import Link from "next/link";
import { PortalHeader } from "@/components/layout/portal-header";
import { useAppAuth } from "@/components/auth/app-auth-provider";

const ROLE_CARDS = [
  {
    role: "Complainant",
    accent: "border-teal-600",
    badge: "bg-teal-50 text-teal-800 border-teal-200",
    summary:
      "Citizens file structured incident reports with supporting evidence and track real-time verification, FIR registration, and station visit schedules.",
  },
  {
    role: "Area Mukhbir",
    accent: "border-amber-600",
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    summary:
      "Assigned local witness for the area. Reviews complaints from their area and confirms whether the incident actually happened before it proceeds to police.",
  },
  {
    role: "Police Officer",
    accent: "border-blue-700",
    badge: "bg-blue-50 text-blue-800 border-blue-200",
    summary:
      "Assigned station handlers convert verified complaints into official FIRs, issue station instructions, and schedule follow-up inquiry dates.",
  },
];

export default function HomePage() {
  const { isLoaded, isSignedIn, signInDemo, isClerkActive } = useAppAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="max-w-3xl">
            <p className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              Online FIR System: Complaint → Mukhbir Verification → FIR
            </p>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Verified Crime Reporting &amp; Precinct Case Intake
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Citizens register complaints with email OTP sign-in. The area
              Mukhbir verifies each complaint as a witness, and the police
              station registers the FIR and schedules your visit.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isLoaded && isSignedIn ? (
                <Link
                  href="/auth-check"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  Continue to Your Portal
                </Link>
              ) : (
                <>
                  <Link
                    href="/sign-in"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    Citizen Sign In (Email OTP)
                  </Link>
                  <Link
                    href="/sign-up"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    Citizen Sign Up (Email OTP)
                  </Link>
                  {!isClerkActive && (
                    <button
                      type="button"
                      onClick={signInDemo}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-amber-300 bg-amber-50 px-5 py-2.5 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
                    >
                      Launch Local Demo Session
                    </button>
                  )}
                </>
              )}
            </div>
            <p className="mt-4 text-sm text-slate-500">
              Mukhbir or Police Officer?{" "}
              <Link href="/staff-login" className="font-medium text-teal-800 underline hover:text-teal-900">
                Staff login with assigned credentials
              </Link>
            </p>
          </div>
        </section>

        <section aria-labelledby="roles-heading" className="mt-10">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
            <h2
              id="roles-heading"
              className="text-xl font-bold tracking-tight text-slate-900"
            >
              System Roles
            </h2>
            <p className="text-sm text-slate-500">
              Citizens sign up with email OTP. Mukhbir and Police Officer
              accounts are assigned by the higher authority.
            </p>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {ROLE_CARDS.map((item) => (
              <article
                key={item.role}
                className={`rounded-xl border border-slate-200 border-t-4 ${item.accent} bg-white p-6`}
              >
                <span
                  className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-semibold ${item.badge}`}
                >
                  {item.role}
                </span>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {item.summary}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="flow-heading"
          className="mt-10 rounded-xl border border-slate-200 bg-white p-6"
        >
          <h2
            id="flow-heading"
            className="text-base font-semibold text-slate-900"
          >
            How a Complaint Becomes an FIR
          </h2>
          <ol className="mt-4 grid gap-4 text-sm text-slate-600 sm:grid-cols-3">
            <li className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <span className="font-mono text-xs font-semibold text-slate-500">
                STEP 01
              </span>
              <p className="mt-1 font-semibold text-slate-900">
                Citizen Registers Complaint
              </p>
              <p className="mt-1">
                Citizen signs in with an email OTP code and files the complaint for the area where it happened.
              </p>
            </li>
            <li className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <span className="font-mono text-xs font-semibold text-slate-500">
                STEP 02
              </span>
              <p className="mt-1 font-semibold text-slate-900">
Mukhbir Witness Verification
              </p>
              <p className="mt-1">
The Mukhbir of that area confirms whether the incident actually happened and approves or rejects it with remarks.
              </p>
            </li>
            <li className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <span className="font-mono text-xs font-semibold text-slate-500">
                STEP 03
              </span>
              <p className="mt-1 font-semibold text-slate-900">
FIR Registration &amp; Station Visit
              </p>
              <p className="mt-1">
The Police Officer registers the FIR with an official FIR number, or rejects it, and schedules the citizen station visit.
              </p>
            </li>
          </ol>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        E-Complaint &amp; Mukhbir Authentication System | UET Lahore OOP Lab
        Project
      </footer>
    </div>
  );
}
