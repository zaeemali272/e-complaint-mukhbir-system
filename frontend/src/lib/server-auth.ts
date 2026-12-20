import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { isClerkConfigured } from "@/lib/clerk-config";
import { DASHBOARD_SECTIONS, ensureSchema, getSql } from "@/lib/db";
import {
  STAFF_SESSION_COOKIE,
  parseStaffSessionToken,
} from "@/lib/staff-auth";
import type { UserProfile, UserRole } from "@/types/user";

/**
 * Unified session resolution.
 * - Staff (Mukhbir / Police Officer): signed staff_session cookie from
 *   username + password login (assigned credentials, no sign-up).
 * - Citizens: Clerk session (email OTP sign-up and login).
 * Staff cookie is checked first.
 */

export interface AuthIdentity {
  kind: "staff" | "clerk";
  /** users.clerk_user_id value: 'staff:<username>' or the Clerk user id. */
  clerkUserId: string;
  username?: string;
}

export interface CurrentProfile extends UserProfile {
  authKind: "staff" | "clerk";
  username?: string;
}

export async function getAuthIdentity(): Promise<AuthIdentity | null> {
  const cookieStore = await cookies();
  const username = parseStaffSessionToken(
    cookieStore.get(STAFF_SESSION_COOKIE)?.value
  );
  if (username) {
    return { kind: "staff", clerkUserId: `staff:${username}`, username };
  }
  if (isClerkConfigured()) {
    const { userId } = await auth();
    if (userId) return { kind: "clerk", clerkUserId: userId };
  }
  return null;
}

type ProfileRow = Record<string, unknown>;

export function mapProfileRow(
  r: ProfileRow,
  identity: AuthIdentity
): CurrentProfile {
  const role = r.role as UserRole;
  return {
    userId: r.user_id as number,
    clerkUserId: r.clerk_user_id as string,
    areaId: r.area_id as number,
    areaName: r.area_name as string,
    stationName: (r.station_name as string | null) ?? null,
    fullName: r.full_name as string,
    cnic: (r.cnic as string | null) ?? "",
    phone: (r.phone as string | null) ?? "",
    email: r.email as string,
    role,
    badgeNumber: (r.badge_number as string | null) ?? null,
    rank: (r.rank as string | null) ?? null,
    createdAt: r.created_at as string,
    dashboardSections: DASHBOARD_SECTIONS[role] ?? [],
    authKind: identity.kind,
    username: identity.username,
  };
}

export async function loadProfileByClerkUserId(
  identity: AuthIdentity
): Promise<CurrentProfile | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT u.user_id, u.clerk_user_id, u.area_id, a.area_name,
           COALESCE(po.station_name, a.station_name) AS station_name,
           u.full_name, u.cnic, u.phone, u.email, u.role,
           po.badge_number, po.rank, u.created_at
    FROM users u
    LEFT JOIN areas a ON u.area_id = a.area_id
    LEFT JOIN police_officers po ON u.user_id = po.user_id
    WHERE u.clerk_user_id = ${identity.clerkUserId} AND u.is_active = true`;
  if (rows.length === 0) return null;
  return mapProfileRow(rows[0] as ProfileRow, identity);
}

/**
 * Current signed-in profile, or null when unauthenticated / no profile yet.
 * Use getAuthIdentity() to distinguish 401 (no session) from 404
 * (citizen session without onboarding profile).
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const identity = await getAuthIdentity();
  if (!identity) return null;
  return loadProfileByClerkUserId(identity);
}

/**
 * Legacy helper kept for the onboarding route.
 * Clerk configured: session userId or null. Production without Clerk:
 * null. Development without Clerk: caller-supplied id for local testing.
 */
export async function resolveClerkUserId(
  suppliedId?: string | null
): Promise<string | null> {
  if (isClerkConfigured()) {
    const { userId } = await auth();
    return userId ?? null;
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return suppliedId?.trim() || null;
}
