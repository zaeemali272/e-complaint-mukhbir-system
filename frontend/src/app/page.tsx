"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Eye,
  FileText,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { isReturningVisitor } from "@/lib/returning-visitor";

const ROLE_CARDS = [
  {
    role: "Complainant",
    icon: UserRound,
    badge: "bg-emerald-50 text-emerald-900 border-emerald-200",
    iconBox: "bg-emerald-50 text-emerald-800",
    summary:
      "Citizens file structured incident reports with supporting evidence and track real-time verification, FIR registration, and station visit schedules.",
  },
  {
    role: "Area Mukhbir",
    icon: Eye,
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    iconBox: "bg-amber-50 text-amber-800",
    summary:
      "Assigned local witness for the area. Reviews complaints from their area and confirms whether the incident actually happened before it proceeds to police.",
  },
  {
    role: "Police Officer",
    icon: ShieldCheck,
    badge: "bg-blue-50 text-blue-900 border-blue-200",
    iconBox: "bg-blue-50 text-blue-800",
    summary:
      "Assigned station handlers convert verified complaints into official FIRs, issue station instructions, and schedule follow-up inquiry dates.",
  },
];

const FLOW_STEPS = [
  {
    icon: FileText,
    title: "Citizen Registers Complaint",
    detail: "Sign in and file the complaint for the area where it happened.",
  },
  {
    icon: Eye,
    title: "Mukhbir Witness Verification",
    detail: "The Mukhbir of that area confirms whether the incident actually happened and approves or rejects it with remarks.",
  },
  {
    icon: BadgeCheck,
    title: "FIR Registration & Station Visit",
    detail: "The Police Officer registers the FIR with an official FIR number, or rejects it, and schedules the citizen station visit.",
  },
];

const AREAS = [
  ["Samanabad", "PS Samanabad"],
  ["Gulberg", "PS Gulberg"],
  ["Model Town", "PS Model Town"],
  ["Johar Town", "PS Johar Town"],
  ["Garhi Shahu", "PS Garhi Shahu"],
  ["Iqbal Town", "PS Iqbal Town"],
] as const;

export default function HomePage() {
  const { isLoaded, isSignedIn, signInDemo, isClerkActive } = useAppAuth();
  const router = useRouter();

  // First-time visitors see the homepage. Returning visitors (signed up
  // once before) who are not currently signed in go straight to login.
  useEffect(() => {
    if (isLoaded && !isSignedIn && isReturningVisitor()) {
      router.replace("/sign-in");
    }
  }, [isLoaded, isSignedIn, router]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="grid lg:grid-cols-[1.15fr_1fr]">
            <div className="p-6 sm:p-10">
              <p className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-gov-green-soft px-2.5 py-1 text-xs font-semibold text-gov-green-dark">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Online FIR System: Complaint → Mukhbir Verification → FIR
              </p>
              <h1 className="mt-4 text-3xl font-bold tracking-tight text-gov-navy sm:text-4xl">
                Verified Crime Reporting &amp; Precinct Case Intake
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Citizens register complaints after sign-in. The area
                Mukhbir verifies each complaint as a witness, and the police
                station registers the FIR and schedules your visit.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                {isLoaded && isSignedIn ? (
                  <Link
                    href="/auth-check"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-gov-green px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-green-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
                  >
                    Continue to Your Portal
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/sign-in"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-gov-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
                    >
                      Citizen Sign In
                    </Link>
                    <Link
                      href="/sign-up"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-gov-navy bg-white px-5 py-2.5 text-sm font-semibold text-gov-navy transition-colors hover:bg-gov-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
                    >
                      Citizen Sign Up
                    </Link>
                    {!isClerkActive && (
                      <button
                        type="button"
                        onClick={signInDemo}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-amber-300 bg-amber-50 px-5 py-2.5 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
                      >
                        Launch Local Demo Session
                      </button>
                    )}
                  </>
                )}
              </div>
              <p className="mt-4 text-sm text-slate-600">
                Mukhbir or Police Officer? Sign in with your{" "}
                <Link href="/staff-login" className="font-semibold text-gov-green underline hover:text-gov-green-dark">
                  assigned staff email
                </Link>{" "}
                — password first, then an OTP code to that email, every session, like citizens.
              </p>
            </div>

            <aside className="border-t border-slate-200 bg-gov-navy-soft/60 p-6 sm:p-8 lg:border-l lg:border-t-0" aria-label="How a complaint becomes an FIR">
              <h2 className="text-sm font-bold tracking-wide text-gov-navy">
                HOW A COMPLAINT BECOMES AN FIR
              </h2>
              <ol className="mt-5 space-y-4">
                {FLOW_STEPS.map((step, i) => (
                  <li key={step.title} className="flex gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-gov-navy text-white">
                      <step.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-xs font-bold tracking-wide text-slate-500">
                        STEP 0{i + 1}
                      </span>
                      <span className="block font-semibold text-slate-900">{step.title}</span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">
                        {step.detail}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </aside>
          </div>
        </section>

        <section aria-labelledby="roles-heading" className="mt-10">
          <h2 id="roles-heading" className="text-xl font-bold tracking-tight text-gov-navy">
            System Roles
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Citizens sign up with email OTP + password. Mukhbir and Police Officer
            accounts are assigned by the higher authority — there is no staff
            registration.
          </p>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {ROLE_CARDS.map((item) => (
              <article key={item.role} className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-semibold ${item.badge}`}>
                    {item.role}
                  </span>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-md ${item.iconBox}`}>
                    <item.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.summary}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="areas-heading" className="mt-10 rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-gov-green" aria-hidden="true" />
            <h2 id="areas-heading" className="text-base font-bold text-gov-navy">
              Covered Areas &amp; Police Stations — Lahore
            </h2>
          </div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.map(([area, station]) => (
              <li key={area} className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gov-green" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">{area}</span>
                  <span className="block text-sm text-slate-600">{station}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <PortalFooter />
    </div>
  );
}
