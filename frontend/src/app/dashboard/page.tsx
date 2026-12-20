"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, RefreshCw } from "lucide-react";
import { PortalHeader } from "@/components/layout/portal-header";
import { PortalFooter } from "@/components/layout/portal-footer";
import { useAppAuth } from "@/components/auth/app-auth-provider";
import {
  CitizenPanel,
  MukhbirPanel,
  OfficerPanel,
} from "@/components/complaints/role-panels";
import { formatDateTime } from "@/components/complaints/complaint-card";
import {
  getComplaints,
  getMyProfile,
  getNotifications,
  markNotificationsRead,
} from "@/lib/api";
import { getDemoProfile } from "@/lib/mock-data";
import type { UserProfile } from "@/types/user";
import type { AppNotification, Complaint } from "@/types/complaint";

type DashboardTab = "mukhbir" | "officer" | "citizen";

const ROLE_TITLES: Record<UserProfile["role"], string> = {
  Complainant: "Citizen Dashboard",
  Mukhbir: "Mukhbir Dashboard",
  PoliceOfficer: "Police Officer Dashboard",
};

export default function DashboardPage() {
  const router = useRouter();
  const { isLoaded, isClerkActive } = useAppAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [tab, setTab] = useState<DashboardTab>("mukhbir");

  const refreshData = useCallback(async () => {
    const [complaintResult, notificationResult] = await Promise.all([
      getComplaints(),
      getNotifications(),
    ]);
    if (complaintResult.data) setComplaints(complaintResult.data);
    if (notificationResult.data) setNotifications(notificationResult.data);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;

    async function load() {
      // Unified session: staff cookie OR Clerk citizen session.
      const result = await getMyProfile();
      if (cancelled) return;

      if (result.data) {
        setProfile(result.data);
        setLoading(false);
        void refreshData();
        return;
      }
      if (result.status === 404) {
        router.replace("/onboarding");
        return;
      }
      if (result.status === 401) {
        router.replace("/sign-in");
        return;
      }
      // Local demo mode (no Clerk keys / no database): fall back to the
      // demo profile so Stage 1 can still be previewed offline.
      if (!isClerkActive) {
        const demo = getDemoProfile();
        if (demo) {
          setProfile(demo);
          setLoading(false);
          return;
        }
        router.replace("/sign-in");
        return;
      }
      setError(result.error ?? "Could not load your profile.");
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isClerkActive, router, retryCount, refreshData]);

  async function handleMarkAllRead() {
    await markNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <PortalHeader />
        <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-12">
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center" role="status">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-gov-green" aria-hidden="true" />
            <p className="mt-4 text-sm font-medium text-slate-700">Loading your dashboard...</p>
          </div>
        </main>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <PortalHeader />
        <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-12">
          <div role="alert" className="w-full rounded-2xl border border-red-200 bg-white p-8 text-center">
            <h1 className="text-lg font-bold text-red-700">Could Not Load Dashboard</h1>
            <p className="mt-2 text-sm text-slate-600">{error ?? "Profile data is unavailable."}</p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setLoading(true);
                setRetryCount((c) => c + 1);
              }}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gov-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-gov-navy-dark"
            >
              Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PortalHeader
        role={profile.role}
        areaName={profile.areaName}
        staffName={profile.authKind === "staff" ? profile.fullName : undefined}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-gov-navy">
              {profile.staffAllAreas
                ? "Mukhbir & Police Officer Dashboard"
                : ROLE_TITLES[profile.role]}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {profile.fullName}
              {profile.username ? ` · ${profile.username}` : ""} ·{" "}
              {profile.staffAllAreas ? "All Areas (Lab)" : profile.areaName}
              {profile.stationName ? ` · ${profile.stationName}` : ""}
              {profile.badgeNumber ? ` · Badge ${profile.badgeNumber}` : ""}
              {profile.rank ? ` · ${profile.rank}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-gov-navy bg-white px-4 py-2 text-sm font-semibold text-gov-navy hover:bg-gov-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh
          </button>
        </div>

        {notifications.length > 0 && (
          <section aria-labelledby="notifications" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="notifications" className="flex items-center gap-2 text-base font-bold text-gov-navy">
                <Bell className="h-4 w-4 text-gov-green" aria-hidden="true" />
                Notifications
                {unread > 0 && (
                  <span className="ml-2 inline-flex items-center rounded-full bg-gov-green px-2 py-0.5 text-xs font-semibold text-white">
                    {unread} new
                  </span>
                )}
              </h2>
              {unread > 0 && (
                <button type="button" onClick={() => void handleMarkAllRead()} className="text-sm font-medium text-gov-green underline hover:text-gov-green-dark">
                  Mark all read
                </button>
              )}
            </div>
            <ul className="mt-3 divide-y divide-slate-100">
              {notifications.slice(0, 10).map((n) => (
                <li key={n.notificationId} className="py-3">
                  <p className={`text-sm ${n.isRead ? "text-slate-600" : "font-semibold text-slate-900"}`}>
                    {n.title}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8">
          {profile.staffAllAreas ? (
            <>
              {/* Dual lab staff account: both queues, all areas. */}
              <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Staff role">
                {(
                  [
                    ["mukhbir", "Mukhbir Verification"],
                    ["officer", "Police Officer FIR"],
                    ...(profile.role === "Complainant"
                      ? [["citizen", "My Complaints"] as const]
                      : []),
                  ] as [DashboardTab, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={tab === value}
                    onClick={() => setTab(value)}
                    className={`min-h-[44px] rounded-md px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green ${
                      tab === value
                        ? "bg-gov-navy text-white"
                        : "border border-gov-navy bg-white text-gov-navy hover:bg-gov-navy-soft"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === "mukhbir" && (
                <MukhbirPanel profile={profile} complaints={complaints} onChanged={() => void refreshData()} />
              )}
              {tab === "officer" && (
                <OfficerPanel
                  profile={profile}
                  complaints={complaints.filter(
                    (c) =>
                      c.status !== "PENDING_MUKHBIR" &&
                      c.status !== "REJECTED_BY_MUKHBIR"
                  )}
                  onChanged={() => void refreshData()}
                />
              )}
              {tab === "citizen" && profile.role === "Complainant" && (
                <CitizenPanel
                  profile={profile}
                  complaints={complaints.filter(
                    (c) => c.complainantUserId === profile.userId
                  )}
                  onChanged={() => void refreshData()}
                />
              )}
            </>
          ) : (
            <>
              {profile.role === "Complainant" && (
                <CitizenPanel profile={profile} complaints={complaints} onChanged={() => void refreshData()} />
              )}
              {profile.role === "Mukhbir" && (
                <MukhbirPanel profile={profile} complaints={complaints} onChanged={() => void refreshData()} />
              )}
              {profile.role === "PoliceOfficer" && (
                <OfficerPanel profile={profile} complaints={complaints} onChanged={() => void refreshData()} />
              )}
            </>
          )}
        </div>
      </main>
      <PortalFooter />
    </div>
  );
}
