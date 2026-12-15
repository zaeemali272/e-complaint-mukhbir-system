"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PortalHeader } from "@/components/layout/portal-header";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import { getAreas, getCurrentUser, submitOnboarding } from "@/lib/api";
import {
  formatCnic,
  formatPhone,
  isValidCnic,
  isValidPhone,
} from "@/lib/validation";
import type { Area, PoliceRank, UserRole } from "@/types/user";

const ROLE_OPTIONS: {
  value: UserRole;
  title: string;
  description: string;
}[] = [
  {
    value: "Complainant",
    title: "Complainant",
    description:
      "Citizen reporting incidents, uploading evidence, and tracking FIR & station schedules.",
  },
  {
    value: "Mukhbir",
    title: "Area Mukhbir",
    description:
      "Assigned local informant (up to 10 per area) verifying pending complaints before FIR registration.",
  },
  {
    value: "PoliceOfficer",
    title: "Police Officer",
    description:
      "Station officer registering official FIRs for verified complaints and scheduling station visits.",
  },
];

const POLICE_RANKS: PoliceRank[] = [
  "ASI",
  "Sub-Inspector",
  "Inspector",
  "SHO",
  "DSP",
];

interface FieldErrors {
  fullName?: string;
  email?: string;
  cnic?: string;
  phone?: string;
  areaId?: string;
  badgeNumber?: string;
  rank?: string;
}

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

  const [checkingExisting, setCheckingExisting] = useState(true);
  const [areas, setAreas] = useState<Area[]>([]);
  const [areasLoading, setAreasLoading] = useState(true);
  const [areasError, setAreasError] = useState<string | null>(null);
  const [isDemoBackend, setIsDemoBackend] = useState(false);

  const [fullNameInput, setFullNameInput] = useState<string | null>(null);
  const fullName = fullNameInput ?? clerkFullName ?? "";
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const email = emailInput ?? clerkEmail ?? "";
  const [cnic, setCnic] = useState("");
  const [phone, setPhone] = useState("");
  const [areaId, setAreaId] = useState<string>("");
  const [role, setRole] = useState<UserRole>("Complainant");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [rank, setRank] = useState<PoliceRank>("Sub-Inspector");
  const [stationName, setStationName] = useState("");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn || !userId) {
      router.replace("/sign-in");
      return;
    }

    let cancelled = false;

    async function loadInitial() {
      const token = await getToken();
      const profileResult = await getCurrentUser(token, userId);

      if (cancelled) return;

      if (profileResult.data) {
        router.replace("/dashboard");
        return;
      }
      setCheckingExisting(false);

      const areasResult = await getAreas(token);
      if (cancelled) return;

      if (areasResult.error || !areasResult.data) {
        setAreasError(
          areasResult.error ?? "Failed to load residential areas."
        );
      } else {
        setAreas(areasResult.data);
        setIsDemoBackend(Boolean(areasResult.isDemo));
      }
      setAreasLoading(false);
    }

    void loadInitial();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, getToken, router, retryCount]);

  const handleRetryAreas = () => {
    setAreasError(null);
    setAreasLoading(true);
    setRetryCount((c) => c + 1);
  };

  const handleAreaChange = (nextAreaId: string) => {
    setAreaId(nextAreaId);
    setFieldErrors((prev) => ({ ...prev, areaId: undefined }));
    const selected = areas.find((a) => String(a.areaId) === nextAreaId);
    if (selected && (!stationName || role === "PoliceOfficer")) {
      setStationName(selected.stationName);
    }
  };

  const validateForm = (): boolean => {
    const errors: FieldErrors = {};

    if (!fullName.trim() || fullName.trim().length < 3) {
      errors.fullName = "Enter your full name (at least 3 characters).";
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
    }
    if (!isValidCnic(cnic)) {
      errors.cnic = "Enter a valid 13-digit CNIC (format: 35202-1234567-1).";
    }
    if (!isValidPhone(phone)) {
      errors.phone =
        "Enter a valid Pakistani mobile number (e.g. 0300-1234567).";
    }
    if (!areaId) {
      errors.areaId = "Select your residential area / precinct.";
    }
    if (role === "PoliceOfficer") {
      if (!badgeNumber.trim()) {
        errors.badgeNumber = "Badge number is required for Police Officers.";
      }
      if (!rank) {
        errors.rank = "Select your official rank.";
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    if (!validateForm() || !userId) return;

    setSubmitting(true);
    const token = await getToken();
    const result = await submitOnboarding(
      {
        clerkUserId: userId,
        fullName: fullName.trim(),
        email: email.trim(),
        cnic: cnic.trim(),
        phone: phone.trim(),
        areaId: Number(areaId),
        role,
        ...(role === "PoliceOfficer"
          ? {
              badgeNumber: badgeNumber.trim(),
              rank,
              stationName: stationName.trim() || undefined,
            }
          : {}),
      },
      token
    );

    if (result.error || !result.data) {
      setSubmitError(
        result.error ?? "Could not complete onboarding. Please try again."
      );
      setSubmitting(false);
      return;
    }

    router.replace("/dashboard");
  };

  if (!isLoaded || checkingExisting) {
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
              Preparing Stage 1 Onboarding...
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="border-b border-slate-200 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                Stage 1: Profile &amp; Role Registration
              </span>
              {isDemoBackend && (
                <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
                  Using Local Demo Areas (Backend Offline)
                </span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Complete Your Civic Profile
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Your Clerk account is authenticated. Complete the details below to
              register your profile in{" "}
              <code className="font-mono text-xs text-slate-800">dbo.Users</code>.
            </p>
          </div>

          {submitError && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800"
            >
              <strong className="font-semibold">Registration Error: </strong>
              {submitError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="fullName"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullNameInput(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  placeholder="e.g. Muhammad Arsal Irfan"
                  className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-2 focus:outline-offset-0 focus:outline-teal-700"
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  aria-describedby={
                    fieldErrors.fullName ? "fullName-error" : undefined
                  }
                />
                {fieldErrors.fullName && (
                  <p id="fullName-error" className="mt-1.5 text-xs text-red-700">
                    {fieldErrors.fullName}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="email"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Email Address <span className="text-red-600">*</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  placeholder="e.g. citizen@example.com"
                  className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-2 focus:outline-offset-0 focus:outline-teal-700"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "email-error" : undefined}
                />
                {fieldErrors.email && (
                  <p id="email-error" className="mt-1.5 text-xs text-red-700">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="cnic"
                  className="block text-sm font-semibold text-slate-800"
                >
                  CNIC Number <span className="text-red-600">*</span>
                </label>
                <input
                  id="cnic"
                  name="cnic"
                  type="text"
                  inputMode="numeric"
                  value={cnic}
                  onChange={(e) => {
                    setCnic(formatCnic(e.target.value));
                    setFieldErrors((prev) => ({ ...prev, cnic: undefined }));
                  }}
                  placeholder="35202-1234567-1"
                  maxLength={15}
                  className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-2 focus:outline-offset-0 focus:outline-teal-700"
                  aria-invalid={Boolean(fieldErrors.cnic)}
                  aria-describedby={fieldErrors.cnic ? "cnic-error" : "cnic-hint"}
                />
                <p id="cnic-hint" className="mt-1 text-xs text-slate-500">
                  13 digits in XXXXX-XXXXXXX-X format
                </p>
                {fieldErrors.cnic && (
                  <p id="cnic-error" className="mt-1 text-xs text-red-700">
                    {fieldErrors.cnic}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Phone Number <span className="text-red-600">*</span>
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(formatPhone(e.target.value));
                    setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  placeholder="0300-1234567"
                  maxLength={13}
                  className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-2 focus:outline-offset-0 focus:outline-teal-700"
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
                />
                {fieldErrors.phone && (
                  <p id="phone-error" className="mt-1.5 text-xs text-red-700">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="areaId"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Residential Area / Precinct{" "}
                  <span className="text-red-600">*</span>
                </label>

                {areasLoading ? (
                  <div className="mt-1.5 flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-600">
                    <span
                      className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-teal-700"
                      aria-hidden="true"
                    />
                    Loading covered areas from GET /api/areas...
                  </div>
                ) : areasError ? (
                  <div
                    role="alert"
                    className="mt-1.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
                  >
                    <span>{areasError}</span>
                    <button
                      type="button"
                      onClick={handleRetryAreas}
                      className="min-h-[36px] rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-100"
                    >
                      Retry
                    </button>
                  </div>
                ) : areas.length === 0 ? (
                  <div className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                    No residential areas are configured yet.
                  </div>
                ) : (
                  <select
                    id="areaId"
                    name="areaId"
                    value={areaId}
                    onChange={(e) => handleAreaChange(e.target.value)}
                    className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-2 focus:outline-offset-0 focus:outline-teal-700"
                    aria-invalid={Boolean(fieldErrors.areaId)}
                    aria-describedby={
                      fieldErrors.areaId ? "areaId-error" : undefined
                    }
                  >
                    <option value="">Select your residential area...</option>
                    {areas.map((area) => (
                      <option key={area.areaId} value={area.areaId}>
                        {area.areaName} ({area.stationName})
                      </option>
                    ))}
                  </select>
                )}

                {fieldErrors.areaId && (
                  <p id="areaId-error" className="mt-1.5 text-xs text-red-700">
                    {fieldErrors.areaId}
                  </p>
                )}
              </div>
            </div>

            <fieldset className="space-y-3">
              <legend className="block text-sm font-semibold text-slate-800">
                Select Your Role <span className="text-red-600">*</span>
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {ROLE_OPTIONS.map((option) => {
                  const selected = role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer flex-col rounded-xl border p-4 transition-colors ${
                        selected
                          ? "border-teal-700 bg-teal-50/70 ring-1 ring-teal-700"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {option.title}
                        </span>
                        <input
                          type="radio"
                          name="role"
                          value={option.value}
                          checked={selected}
                          onChange={() => setRole(option.value)}
                          className="h-4 w-4 accent-teal-700"
                        />
                      </div>
                      <span className="mt-2 text-xs leading-relaxed text-slate-600">
                        {option.description}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {role === "PoliceOfficer" && (
              <section
                aria-label="Police Officer Credentials"
                className="rounded-xl border border-blue-200 bg-blue-50/60 p-5"
              >
                <h2 className="text-sm font-bold text-blue-950">
                  Police Officer Verification Details (
                  <code className="font-mono text-xs">dbo.PoliceOfficers</code>)
                </h2>
                <p className="mt-1 text-xs text-blue-900">
                  These credentials link your user account to your assigned
                  police station record.
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="badgeNumber"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Badge Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="badgeNumber"
                      name="badgeNumber"
                      type="text"
                      value={badgeNumber}
                      onChange={(e) => {
                        setBadgeNumber(e.target.value);
                        setFieldErrors((prev) => ({
                          ...prev,
                          badgeNumber: undefined,
                        }));
                      }}
                      placeholder="e.g. LHR-4821"
                      className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700"
                      aria-invalid={Boolean(fieldErrors.badgeNumber)}
                    />
                    {fieldErrors.badgeNumber && (
                      <p className="mt-1 text-xs text-red-700">
                        {fieldErrors.badgeNumber}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="rank"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Official Rank <span className="text-red-600">*</span>
                    </label>
                    <select
                      id="rank"
                      name="rank"
                      value={rank}
                      onChange={(e) => setRank(e.target.value as PoliceRank)}
                      className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700"
                    >
                      {POLICE_RANKS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="stationName"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Police Station
                    </label>
                    <input
                      id="stationName"
                      name="stationName"
                      type="text"
                      value={stationName}
                      onChange={(e) => setStationName(e.target.value)}
                      placeholder="Auto-filled from area"
                      className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700"
                    />
                  </div>
                </div>
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
              <p className="text-xs text-slate-500">
                Submits to{" "}
                <code className="font-mono text-slate-700">
                  POST /api/users/onboarding
                </code>
              </p>
              <button
                type="submit"
                disabled={submitting || areasLoading}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {submitting ? "Saving Profile..." : "Complete Onboarding"}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
