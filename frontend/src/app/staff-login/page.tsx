import Link from "next/link";
import { KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";

/**
 * Mukhbir / Police Officer access explainer.
 * Staff no longer use a separate username/password login: the higher
 * authority assigns the staff email in Clerk / staff_assignments, and the
 * employee signs in with that email + password like citizens. There is no
 * staff sign-up. Lab setup: one assigned email holds both Mukhbir and
 * Police Officer access for all areas.
 */
export default function StaffLoginPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader hideAuthActions />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="w-full rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-md bg-gov-green-soft text-gov-green">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-gov-navy">
            Mukhbir / Police Officer Access
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Staff accounts are issued by the higher authority — there is no
            staff sign-up and no separate staff password. Your email is
            assigned to your staff role in advance.
          </p>
          <ol className="mt-6 space-y-4 text-sm text-slate-700">
            <li className="flex gap-3">
              <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-gov-green" aria-hidden="true" />
              <span>
                Go to sign-in and enter your <strong>assigned staff email</strong>.
              </span>
            </li>
            <li className="flex gap-3">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-gov-green" aria-hidden="true" />
              <span>
                Enter your <strong>password</strong>, then the <strong>OTP code</strong> sent to your email — both asked every browser session. Your email is remembered and prefilled.
              </span>
            </li>
            <li className="flex gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-gov-green" aria-hidden="true" />
              <span>
                Your Mukhbir / Police Officer dashboard opens automatically —
                no sign-up, no onboarding form.
              </span>
            </li>
          </ol>
          <Link
            href="/sign-in"
            className="mt-7 flex min-h-[44px] w-full items-center justify-center rounded-md bg-gov-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-gov-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
          >
            Sign In With Assigned Email
          </Link>
          <p className="mt-4 text-center text-sm text-slate-600">
            Citizen?{" "}
            <Link href="/sign-up" className="font-semibold text-gov-green underline hover:text-gov-green-dark">
              Register with email OTP + password
            </Link>
          </p>
        </div>
      </main>
      <PortalFooter />
    </div>
  );
}
