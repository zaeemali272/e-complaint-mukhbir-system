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
 *   access is assigned by the higher authority in staff_assignments —
 *   there is NO staff sign-up. Lab setup: the single assigned email
 *   zaeemali272@gmail.com holds BOTH staff roles for all areas; that
 *   capability is layered onto the account's profile (which may also be
 *   a citizen profile) as isStaff/staffRoles/staffAllAreas.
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

interface StaffAssignment {
  email: string;
  role: "Mukhbir" | "PoliceOfficer" | "Staff";
  areaId: number | null;
  fullName: string;
  badgeNumber: string | null;
  rank: string | null;
}

/** Clerk primary email for the session, server-side only (never client). */
async function clerkPrimaryEmail(
  identity: AuthIdentity
): Promise<{ email: string; fullName: string | null } | null> {
  if (identity.kind !== "clerk" || !isClerkConfigured()) return null;
  try {
    const user = await currentUser();
    if (!user || user.id !== identity.clerkUserId) return null;
    const primary =
      user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId) ??
      user.emailAddresses[0];
    const email = primary?.emailAddress?.trim().toLowerCase();
    if (!email) return null;
    return { email, fullName: user.fullName };
  } catch {
    return null;
  }
}

async function findStaffAssignment(
  email: string
): Promise<StaffAssignment | null> {
  const sql = getSql();
  const rows = await sql`
    SELECT email, role, area_id, full_name, badge_number, rank
    FROM staff_assignments
    WHERE lower(email) = ${email} AND is_active = true`;
  if (rows.length === 0) return null;
  const a = rows[0];
  return {
    email: a.email as string,
    role: a.role as StaffAssignment["role"],
    areaId: (a.area_id as number | null) ?? null,
    fullName: a.full_name as string,
    badgeNumber: (a.badge_number as string | null) ?? null,
    rank: (a.rank as string | null) ?? null,
  };
}

/** Layer staff capability onto a profile from its assignment (if any). */
function applyStaffAssignment(
  profile: CurrentProfile,
  assignment: StaffAssignment | null
): CurrentProfile {
  if (!assignment) {
    // Legacy single-role staff profiles keep their queue access.
    if (profile.role === "Mukhbir" || profile.role === "PoliceOfficer") {
      profile.isStaff = true;
      profile.staffRoles = [profile.role];
      profile.staffAllAreas = false;
    }
    return profile;
  }
  profile.isStaff = true;
  if (assignment.role === "Staff") {
    profile.staffRoles = ["Mukhbir", "PoliceOfficer"];
    profile.staffAllAreas = true;
    profile.dashboardSections = [
      ...DASHBOARD_SECTIONS.Mukhbir,
      ...DASHBOARD_SECTIONS.PoliceOfficer,
      ...(profile.role === "Complainant"
        ? DASHBOARD_SECTIONS.Complainant
        : []),
    ];
  } else {
    profile.staffRoles = [assignment.role];
    profile.staffAllAreas = false;
  }
  return profile;
}

/**
 * First sign-in with an authority-assigned staff email and no profile yet:
 * provision one so staff never see citizen onboarding. Dual 'Staff'
 * assignment provisions a Complainant base profile (area 1 default) so the
 * same account can also file/track complaints; staff capability is layered
 * on by applyStaffAssignment. Single-role assignments provision that role.
 */
async function provisionStaffProfileIfAssigned(
  identity: AuthIdentity,
  clerk: { email: string; fullName: string | null },
  assignment: StaffAssignment
): Promise<boolean> {
  const sql = getSql();
  const profileRole =
    assignment.role === "Staff" ? "Complainant" : assignment.role;
  const areaId = assignment.areaId ?? 1;
  const inserted = await sql`
    INSERT INTO users (clerk_user_id, area_id, full_name, email, role)
    VALUES (${identity.clerkUserId}, ${areaId},
            ${clerk.fullName || assignment.fullName || clerk.email},
            ${clerk.email}, ${profileRole})
    ON CONFLICT (clerk_user_id) DO NOTHING
    RETURNING user_id`;
  if (inserted.length === 0) return false;
  const userId = inserted[0].user_id as number;
  if (assignment.role === "PoliceOfficer") {
    const areas = await sql`
      SELECT station_name FROM areas WHERE area_id = ${areaId}`;
    await sql`
      INSERT INTO police_officers (user_id, area_id, badge_number, rank, station_name)
      VALUES (${userId}, ${areaId}, ${assignment.badgeNumber}, ${assignment.rank},
              ${areas[0]?.station_name ?? ""})
      ON CONFLICT (user_id) DO NOTHING`;
  }
  return true;
}

const PROFILE_SELECT = `
  SELECT u.user_id, u.clerk_user_id, u.area_id, a.area_name,
         COALESCE(po.station_name, a.station_name) AS station_name,
         u.full_name, u.cnic, u.phone, u.email, u.role,
         po.badge_number, po.rank, u.created_at
  FROM users u
  LEFT JOIN areas a ON u.area_id = a.area_id
  LEFT JOIN police_officers po ON u.user_id = po.user_id
  WHERE u.clerk_user_id = $1 AND u.is_active = true`;

export async function loadProfileByClerkUserId(
  identity: AuthIdentity
): Promise<CurrentProfile | null> {
  await ensureSchema();
  const sql = getSql();
  let rows = await sql.query(PROFILE_SELECT, [identity.clerkUserId]);

  // Staff capability comes from the assignment table, matched on the
  // Clerk-verified email (or the stored profile email for legacy staff).
  const clerk = rows.length === 0 || identity.kind === "clerk"
    ? await clerkPrimaryEmail(identity)
    : null;
  const emailForAssignment =
    clerk?.email ??
    (rows.length > 0
      ? String(rows[0].email ?? "").trim().toLowerCase()
      : null);
  const assignment = emailForAssignment
    ? await findStaffAssignment(emailForAssignment)
    : null;

  if (rows.length === 0) {
    if (!clerk || !assignment) return null;
    if (!(await provisionStaffProfileIfAssigned(identity, clerk, assignment))) {
      return null;
    }
    rows = await sql.query(PROFILE_SELECT, [identity.clerkUserId]);
    if (rows.length === 0) return null;
  }
  return applyStaffAssignment(
    mapProfileRow(rows[0] as ProfileRow, identity),
    assignment
  );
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
