import { NextResponse, connection, type NextRequest } from "next/server";
import {
  DASHBOARD_SECTIONS,
  ensureSchema,
  getSql,
  isDatabaseConfigured,
} from "@/lib/db";
import {
  getAuthIdentity,
  loadProfileByClerkUserId,
  resolveClerkUserId,
} from "@/lib/server-auth";
import type { OnboardingPayload } from "@/types/user";

function badRequest(message: string) {
  return NextResponse.json({ message }, { status: 400 });
}
function conflict(message: string) {
  return NextResponse.json({ message }, { status: 409 });
}

/**
 * Citizen onboarding only. Public sign-up (Clerk email OTP) is for
 * complainants; Mukhbir and Police Officer accounts are assigned by the
 * higher authority (staff_assignments by email, assigned in Clerk/system)
 * and sign in with email OTP — they never sign up or onboard here. Lab
 * setup: one assigned email holds both staff roles (see db.ts).
 * Any role sent by the client is ignored; the role is forced Complainant.
 */
export async function POST(request: NextRequest) {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Database is not configured." },
      { status: 503 }
    );
  }

  let body: OnboardingPayload;
  try {
    body = (await request.json()) as OnboardingPayload;
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const identity = await getAuthIdentity();
  if (identity?.kind === "staff") {
    return NextResponse.json(
      { message: "Staff accounts do not use citizen onboarding." },
      { status: 403 }
    );
  }
  if (identity?.kind === "clerk") {
    // Assigned staff email: provision + return the staff profile instead
    // of creating a citizen profile.
    const existingProfile = await loadProfileByClerkUserId(identity);
    if (
      existingProfile &&
      (existingProfile.role !== "Complainant" || existingProfile.isStaff)
    ) {
      // Assigned staff (incl. dual lab account): profile already exists,
      // citizen onboarding never creates a second one.
      return NextResponse.json(existingProfile);
    }
  }
  const clerkUserId =
    identity?.clerkUserId ?? (await resolveClerkUserId(body.clerkUserId));
  if (!clerkUserId) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }
  for (const field of ["fullName", "cnic", "phone", "email"] as const) {
    if (!body[field]?.trim()) return badRequest(`${field} is required.`);
  }
  if (!Number.isInteger(body.areaId)) {
    return badRequest("areaId is required.");
  }

  await ensureSchema();
  const sql = getSql();

  const areas = await sql`
    SELECT area_name, station_name FROM areas WHERE area_id = ${body.areaId}`;
  if (areas.length === 0) {
    return badRequest("Selected AreaId does not exist.");
  }
  const areaName = areas[0].area_name as string;
  const stationName = areas[0].station_name as string;

  const existing = await sql`
    SELECT COUNT(*)::int AS count FROM users WHERE clerk_user_id = ${clerkUserId}`;
  if (existing[0].count > 0) {
    return conflict("This user has already completed onboarding.");
  }

  try {
    const inserted = await sql`
      INSERT INTO users (clerk_user_id, area_id, full_name, cnic, phone, email, role)
      VALUES (${clerkUserId}, ${body.areaId}, ${body.fullName.trim()},
              ${body.cnic.trim()}, ${body.phone.trim()}, ${body.email.trim()},
              'Complainant')
      RETURNING user_id, created_at`;

    return NextResponse.json(
      {
        userId: inserted[0].user_id,
        clerkUserId,
        areaId: body.areaId,
        areaName,
        stationName,
        fullName: body.fullName.trim(),
        cnic: body.cnic.trim(),
        phone: body.phone.trim(),
        email: body.email.trim(),
        role: "Complainant",
        badgeNumber: null,
        rank: null,
        createdAt: inserted[0].created_at,
        dashboardSections: DASHBOARD_SECTIONS.Complainant,
        authKind: "clerk",
      },
      { status: 201 }
    );
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "23505") {
      return conflict("A record with this user already exists.");
    }
    throw error;
  }
}
