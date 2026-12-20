import { auth, currentUser } from "@clerk/nextjs/server";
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
 * - Everyone signs in through Clerk (email OTP / Google). Citizens
 *   self-register and onboard as Complainant. Mukhbir / Police Officer
 *   emails are pre-assigned by the higher authority in staff_assignments;
 *   on first sign-in their profile is auto-provisioned with the assigned
 *   role + area (see provisionStaffProfileIfAssigned).
 * - Legacy: a signed staff_session cookie from the old username/password
 *   login is still honoured until it expires, but there is no longer any
 *   username/password login path in the UI or API.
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

/**
 * If the signed-in Clerk user's primary email is in staff_assignments
 * (assigned by the higher authority), create their Mukhbir / Police
 * Officer profile. Returns true when a profile was provisioned.
 * Email comes from Clerk currentUser() (Backend API), never from the
 * client, so a citizen cannot claim a staff role by sending an email.
 */
async function provisionStaffProfileIfAssigned(
  identity: AuthIdentity
): Promise<boolean> {
  if (identity.kind !== "clerk" || !isClerkConfigured()) return false;
  let email: string | null = null;
  let clerkFullName: string | null = null;
  try {
    const user = await currentUser();
    if (!user || user.id !== identity.clerkUserId) return false;
    const primary =
      user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId) ??
      user.emailAddresses[0];
    email = primary?.emailAddress?.trim().toLowerCase() ?? null;
    clerkFullName = user.fullName;
  } catch {
    return false;
  }
  if (!email) return false;

  const sql = getSql();
  const assignments = await sql`
    SELECT email, role, area_id, full_name, badge_number, rank
    FROM staff_assignments
    WHERE lower(email) = ${email} AND is_active = true`;
  if (assignments.length === 0) return false;
  const a = assignments[0];

  const inserted = await sql`
    INSERT INTO users (clerk_user_id, area_id, full_name, email, role)
    VALUES (${identity.clerkUserId}, ${a.area_id},
            ${(a.full_name as string) || clerkFullName || email},
            ${email}, ${a.role})
    ON CONFLICT (clerk_user_id) DO NOTHING
    RETURNING user_id`;
  if (inserted.length === 0) return false;
  const userId = inserted[0].user_id as number;

  if (a.role === "PoliceOfficer") {
    const areas = await sql`
      SELECT station_name FROM areas WHERE area_id = ${a.area_id}`;
    await sql`
      INSERT INTO police_officers (user_id, area_id, badge_number, rank, station_name)
      VALUES (${userId}, ${a.area_id}, ${a.badge_number}, ${a.rank},
              ${areas[0]?.station_name ?? ""})
      ON CONFLICT (user_id) DO NOTHING`;
  }
  return true;
}

export async function loadProfileByClerkUserId(
  identity: AuthIdentity
): Promise<CurrentProfile | null> {
  await ensureSchema();
  const sql = getSql();
  let rows = await sql`
    SELECT u.user_id, u.clerk_user_id, u.area_id, a.area_name,
           COALESCE(po.station_name, a.station_name) AS station_name,
           u.full_name, u.cnic, u.phone, u.email, u.role,
           po.badge_number, po.rank, u.created_at
    FROM users u
    LEFT JOIN areas a ON u.area_id = a.area_id
    LEFT JOIN police_officers po ON u.user_id = po.user_id
    WHERE u.clerk_user_id = ${identity.clerkUserId} AND u.is_active = true`;
  if (rows.length === 0) {
    // First sign-in with an authority-assigned staff email: provision the
    // Mukhbir / Police Officer profile and skip citizen onboarding.
    if (!(await provisionStaffProfileIfAssigned(identity))) return null;
    rows = await sql`
      SELECT u.user_id, u.clerk_user_id, u.area_id, a.area_name,
             COALESCE(po.station_name, a.station_name) AS station_name,
             u.full_name, u.cnic, u.phone, u.email, u.role,
             po.badge_number, po.rank, u.created_at
      FROM users u
      LEFT JOIN areas a ON u.area_id = a.area_id
      LEFT JOIN police_officers po ON u.user_id = po.user_id
      WHERE u.clerk_user_id = ${identity.clerkUserId} AND u.is_active = true`;
    if (rows.length === 0) return null;
  }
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
