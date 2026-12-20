import Link from "next/link";
import { Phone, Siren } from "lucide-react";
import { PortalEmblem } from "@/components/layout/portal-header";

export function PortalFooter() {
  return (
    <footer className="mt-auto bg-gov-navy text-slate-200">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            <PortalEmblem className="h-10 w-10" />
            <p className="font-bold text-white">E-Complaint &amp; Mukhbir Portal</p>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Online complaint registration with Mukhbir witness verification
            and police FIR registration for Lahore precincts.
          </p>
        </div>
        <nav aria-label="Quick links">
          <h2 className="text-sm font-bold tracking-wide text-white">Quick Links</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white hover:underline" href="/">Portal Home</Link></li>
            <li><Link className="hover:text-white hover:underline" href="/sign-in">Citizen Sign In</Link></li>
            <li><Link className="hover:text-white hover:underline" href="/sign-up">Citizen Registration</Link></li>
            <li><Link className="hover:text-white hover:underline" href="/staff-login">Mukhbir / Officer Access</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className="text-sm font-bold tracking-wide text-white">Emergency Helplines</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <Siren className="h-4 w-4 shrink-0" aria-hidden="true" /> Police Emergency: <strong className="text-white">15</strong>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" /> Rescue 1122: <strong className="text-white">1122</strong>
            </li>
            <li className="text-slate-300">For emergencies, call immediately — do not wait for online verification.</li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-bold tracking-wide text-white">About This System</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            A model online FIR system built as a UET Lahore OOP / Database
            Systems lab project. It is not an official government website.
          </p>
        </div>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-slate-300 sm:px-6">
          E-Complaint &amp; Mukhbir System · UET Lahore OOP Lab Project ·
          Citizens sign in with email OTP; Mukhbir and Police Officer accounts
          are assigned by the higher authority.
        </p>
      </div>
    </footer>
  );
}
