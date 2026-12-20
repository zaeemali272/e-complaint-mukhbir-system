"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PortalHeader } from "@/components/layout/portal-header";
import { staffLogin } from "@/lib/api";

const inputClass =
  "mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30";

/**
 * Mukhbir / Police Officer login with assigned credentials.
 * Staff accounts are issued by the higher authority — there is no
 * staff sign-up. Citizens use email OTP at /sign-in and /sign-up.
 */
export default function StaffLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await staffLogin(username.trim(), password);
    setSubmitting(false);
    if (result.error || !result.data) {
      setError(result.error ?? "Invalid username or password.");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">
            Mukhbir / Police Officer Login
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with the username and password assigned to you by the
            higher authority. Staff accounts cannot be registered online.
          </p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="staff-username" className="block text-sm font-medium text-slate-800">
                Username
              </label>
              <input
                id="staff-username"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. mukhbir.samanabad"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="staff-password" className="block text-sm font-medium text-slate-800">
                Password
              </label>
              <input
                id="staff-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-500">
            Citizen?{" "}
            <Link href="/sign-in" className="font-medium text-teal-800 underline hover:text-teal-900">
              Sign in with email OTP
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
