"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ShieldCheck, UserPlus, LogOut } from "lucide-react";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";

/**
 * Higher-authority admin: assign Mukhbir / Police Officer accounts.
 * Protected by ADMIN_PASSWORD (server-checked, httpOnly session cookie).
 * Assigning creates the Clerk account (email + assigned password) and the
 * staff_assignments row (role + precinct). Staff then sign in with
 * password + email OTP and see only their precinct queue.
 */

interface Assignment {
  assignmentId: number;
  email: string;
  role: string;
  areaId: number | null;
  areaName: string | null;
  stationName: string | null;
  fullName: string;
  badgeNumber: string | null;
  rank: string | null;
  isActive: boolean;
}

interface Area {
  areaId: number;
  areaName: string;
  stationName: string;
}

const inputClass =
  "mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-gov-navy focus:ring-2 focus:ring-gov-navy/20 disabled:bg-slate-50";
const labelClass = "text-sm font-semibold text-slate-800";

export default function AdminPage() {
  const [state, setState] = useState<"loading" | "login" | "ready" | "unconfigured">(
    "loading"
  );
  const [setupMessage, setSetupMessage] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"Mukhbir" | "PoliceOfficer">("Mukhbir");
  const [areaId, setAreaId] = useState("");
  const [fullName, setFullName] = useState("");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [rank, setRank] = useState("");

  const loadAssignments = useCallback(async () => {
    const res = await fetch("/api/admin/assignments");
    const data = (await res.json().catch(() => ({}))) as {
      assignments?: Assignment[];
      message?: string;
    };
    if (res.status === 503) {
      setSetupMessage(data.message ?? "Admin is not configured.");
      setState("unconfigured");
      return;
    }
    if (res.status === 401) {
      setState("login");
      return;
    }
    if (!res.ok) {
      setError(data.message ?? "Could not load assignments.");
      setState("login");
      return;
    }
    setAssignments(data.assignments ?? []);
    setState("ready");
  }, []);

  useEffect(() => {
    void (async () => {
      await loadAssignments();
    })();
    void (async () => {
      const res = await fetch("/api/areas").catch(() => null);
      if (res?.ok) setAreas((await res.json()) as Area[]);
    })();
  }, [loadAssignments]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? "Admin login failed.");
        return;
      }
      setAdminPassword("");
      await loadAssignments();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAssign(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          role,
          areaId: Number(areaId),
          fullName,
          badgeNumber,
          rank,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? "Assignment failed.");
        return;
      }
      setSuccess(data.message ?? "Assignment saved.");
      setEmail("");
      setPassword("");
      setFullName("");
      setBadgeNumber("");
      setRank("");
      await loadAssignments();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeactivate(targetEmail: string) {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/assignments/deactivate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setError(data.message ?? "Deactivate failed.");
        return;
      }
      setSuccess(data.message ?? "Assignment deactivated.");
      await loadAssignments();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
    setState("login");
    setAssignments([]);
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader hideAuthActions />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-md bg-gov-green-soft text-gov-green">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-gov-navy">
              Admin — Staff Assignments
            </h1>
            <p className="text-sm text-slate-600">
              Higher authority assigns Mukhbir / Police Officer email, password,
              role and precinct. No staff sign-up.
            </p>
          </div>
          {state === "ready" && (
            <button
              type="button"
              onClick={handleLogout}
              className="ml-auto inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {success}
          </p>
        )}

        {state === "loading" && (
          <p className="mt-8 text-sm text-slate-600">Loading…</p>
        )}

        {state === "unconfigured" && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm leading-relaxed text-amber-900">
            <p className="font-semibold">Admin setup required</p>
            <p className="mt-2">{setupMessage}</p>
            <p className="mt-2">
              Local run: add <code>ADMIN_PASSWORD=your-strong-password</code> to{" "}
              <code>frontend/.env.local</code> and restart{" "}
              <code>npm run dev</code>. There is no default admin password.
            </p>
          </div>
        )}

        {state === "login" && (
          <form
            onSubmit={handleLogin}
            className="mt-6 max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <label htmlFor="admin-password" className={labelClass}>
              Admin password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Enter ADMIN_PASSWORD"
              className={inputClass}
            />
            <button
              type="submit"
              disabled={busy}
              className="mt-4 min-h-[44px] w-full rounded-lg bg-gov-navy px-4 text-sm font-semibold text-white hover:bg-gov-navy-dark disabled:opacity-60"
            >
              {busy ? "Please wait…" : "Open admin"}
            </button>
          </form>
        )}

        {state === "ready" && (
          <>
            <form
              onSubmit={handleAssign}
              className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <h2 className="flex items-center gap-2 text-base font-bold text-gov-navy">
                <UserPlus className="h-5 w-5 text-gov-green" aria-hidden="true" />
                Assign staff account
              </h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="staff-email" className={labelClass}>Staff email</label>
                  <input id="staff-email" type="email" required value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="officer@example.com" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="staff-password" className={labelClass}>Assigned password</label>
                  <input id="staff-password" type="password" required value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 15 characters" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="staff-name" className={labelClass}>Full name</label>
                  <input id="staff-name" type="text" required value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ahmed Khan" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="staff-role" className={labelClass}>Role</label>
                  <select id="staff-role" value={role}
                    onChange={(e) => setRole(e.target.value as "Mukhbir" | "PoliceOfficer")}
                    className={inputClass}>
                    <option value="Mukhbir">Mukhbir (witness)</option>
                    <option value="PoliceOfficer">Police Officer</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="staff-area" className={labelClass}>Precinct / area</label>
                  <select id="staff-area" required value={areaId}
                    onChange={(e) => setAreaId(e.target.value)} className={inputClass}>
                    <option value="">Select precinct</option>
                    {areas.map((a) => (
                      <option key={a.areaId} value={a.areaId}>
                        {a.areaName} ({a.stationName})
                      </option>
                    ))}
                  </select>
                </div>
                {role === "PoliceOfficer" && (
                  <>
                    <div>
                      <label htmlFor="staff-badge" className={labelClass}>Badge number</label>
                      <input id="staff-badge" type="text" required value={badgeNumber}
                        onChange={(e) => setBadgeNumber(e.target.value)}
                        placeholder="e.g. OFF-101" className={inputClass} />
                    </div>
                    <div>
                      <label htmlFor="staff-rank" className={labelClass}>Rank</label>
                      <input id="staff-rank" type="text" required value={rank}
                        onChange={(e) => setRank(e.target.value)}
                        placeholder="e.g. Inspector" className={inputClass} />
                    </div>
                  </>
                )}
              </div>
              <button
                type="submit"
                disabled={busy}
                className="mt-5 min-h-[44px] rounded-lg bg-gov-navy px-5 text-sm font-semibold text-white hover:bg-gov-navy-dark disabled:opacity-60"
              >
                {busy ? "Please wait…" : "Create account & assign"}
              </button>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Creates the Clerk account with this password (or resets the
                password if the email already exists) and saves the role +
                precinct assignment. Staff sign in with password, then email OTP.
              </p>
            </form>

            <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-gov-navy">Current assignments</h2>
              {assignments.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">No assignments yet.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {assignments.map((a) => (
                    <li key={a.assignmentId} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">
                          {a.fullName}{" "}
                          <span className="font-normal text-slate-500">({a.email})</span>
                        </p>
                        <p className="text-slate-600">
                          {a.role === "Staff"
                            ? "Mukhbir + Police Officer (dual lab account, all areas)"
                            : a.role === "PoliceOfficer"
                              ? `Police Officer${a.rank ? ` · ${a.rank}` : ""}${a.badgeNumber ? ` · ${a.badgeNumber}` : ""}`
                              : "Mukhbir"}
                          {a.areaName ? ` — ${a.areaName} (${a.stationName})` : ""}
                          {!a.isActive && " — deactivated"}
                        </p>
                      </div>
                      {a.isActive && a.role !== "Staff" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDeactivate(a.email)}
                          className="min-h-[36px] rounded-lg border border-red-200 bg-white px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                        >
                          Deactivate
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
      <PortalFooter />
    </div>
  );
}
