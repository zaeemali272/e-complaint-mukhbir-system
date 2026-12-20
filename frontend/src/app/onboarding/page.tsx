"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { getAreas, getMyProfile, submitOnboarding } from "@/lib/api";
import {
  formatCnic,
  formatPhone,
  isValidCnic,
  isValidPhone,
} from "@/lib/validation";
import type { Area } from "@/types/user";

const inputClass =
  "mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-gov-green focus:outline-none focus:ring-2 focus:ring-gov-green/30";
const labelClass = "block text-sm font-medium text-slate-800";

/**
 * Citizen onboarding. Public sign-up (email OTP) is only for citizens /
 * complainants. Mukhbir and Police Officer accounts are assigned by the
 * higher authority by assigned email and sign in with email OTP — no role selection here.
 */
export default function OnboardingPage() {
  const router = useRouter();
  const {
    isLoaded,
    isSignedIn,
    userId,
    fullName: clerkFullName,
    email: clerkEmail,
    getToken,
  } = useAppAuth();

  const [areas, setAreas] = useState<Area[]>([]);
  const [fullNameInput, setFullNameInput] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [cnic, setCnic] = useState("");
  const [phone, setPhone] = useState("");
  const [areaId, setAreaId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fullName = fullNameInput ?? clerkFullName ?? "";
  const email = emailInput ?? clerkEmail ?? "";

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn || !userId) {
      router.replace("/sign-in");
      return;
    }
    let cancelled = false;
    void (async () => {
      const profile = await getMyProfile();
      if (!cancelled && profile.data) {
        router.replace("/dashboard");
        return;
      }
      const token = await getToken();
      const areasResult = await getAreas(token);
      if (!cancelled && areasResult.data) setAreas(areasResult.data);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, getToken, router]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (fullName.trim().length < 3) {
      setError("Enter your full name (at least 3 characters).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!isValidCnic(cnic)) {
      setError("Enter a valid CNIC (35202-1234567-1).");
      return;
    }
    if (!isValidPhone(phone)) {
      setError("Enter a valid mobile number (03XX-XXXXXXX).");
      return;
    }
    if (!areaId) {
      setError("Select your area.");
      return;
    }
    setSubmitting(true);
    const token = await getToken();
    const result = await submitOnboarding(
      {
        clerkUserId: userId ?? "",
        fullName: fullName.trim(),
        email: email.trim(),
        cnic,
        phone,
        areaId: Number(areaId),
      },
      token
    );
    setSubmitting(false);
    if (result.error || !result.data) {
      setError(result.error ?? "Could not complete registration.");
      return;
    }
    router.replace("/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-xl font-bold text-gov-navy">
            Citizen Registration
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Complete your details to register complaints and track FIRs.
            Mukhbir and Police Officer accounts are issued by the higher
            authority — staff sign in with their assigned email and OTP (
            <Link href="/staff-login" className="font-semibold text-gov-green underline hover:text-gov-green-dark">
              staff access
            </Link>
            ).
          </p>

          <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fullName" className={labelClass}>Full name</label>
              <input id="fullName" required value={fullName} onChange={(e) => setFullNameInput(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>Email</label>
              <input id="email" type="email" required value={email} onChange={(e) => setEmailInput(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="cnic" className={labelClass}>CNIC</label>
              <input id="cnic" required inputMode="numeric" placeholder="35202-1234567-1" value={cnic} onChange={(e) => setCnic(formatCnic(e.target.value))} className={inputClass} />
            </div>
            <div>
              <label htmlFor="phone" className={labelClass}>Mobile number</label>
              <input id="phone" required inputMode="tel" placeholder="0300-1234567" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="area" className={labelClass}>Your area</label>
              <select id="area" required value={areaId} onChange={(e) => setAreaId(e.target.value)} className={inputClass}>
                <option value="">Select area</option>
                {areas.map((a) => (
                  <option key={a.areaId} value={a.areaId}>
                    {a.areaName} ({a.stationName})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Complaints you file are verified by the Mukhbir of the area
                where the incident happened.
              </p>
            </div>
            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-2">
                {error}
              </p>
            )}
            <div className="sm:col-span-2">
              <button type="submit" disabled={submitting} className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gov-green px-6 py-2.5 text-sm font-semibold text-white hover:bg-gov-green-dark disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green">
                {submitting ? "Registering..." : "Complete Registration"}
              </button>
            </div>
          </form>
        </div>
      </main>
      <PortalFooter />
    </div>
  );
}
