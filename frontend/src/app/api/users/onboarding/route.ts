import { NextResponse, connection, type NextRequest } from "next/server";
import {
  DASHBOARD_SECTIONS,
  ensureSchema,
  getSql,
  isDatabaseConfigured,
} from "@/lib/db";
import { resolveClerkUserId } from "@/lib/server-auth";
import type { OnboardingPayload } from "@/types/user";

const ALLOWED_ROLES = new Set(["Complainant", "Mukhbir", "PoliceOfficer"]);

function badRequest(message: string) {
  return NextResponse.json({ message }, { status: 400 });
}
function conflict(message: string) {
  return NextResponse.json({ message }, { status: 409 });
}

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

  const clerkUserId = await resolveClerkUserId(body.clerkUserId);
  if (!clerkUserId) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }
  if (!ALLOWED_ROLES.has(body.role)) {
    return badRequest("Role must be Complainant, Mukhbir, or PoliceOfficer.");
  }
  if (
    body.role === "PoliceOfficer" &&
    (!body.badgeNumber?.trim() || !body.rank?.trim())
  ) {
    return badRequest("BadgeNumber and Rank are required for PoliceOfficer.");
  }
  for (const field of ["fullName", "cnic", "phone", "email"] as const) {
    if (!body[field]?.trim()) return badRequest(`${field} is required.`);
  }

  await ensureSchema();
  const sql = getSql();

  const areas = await sql`
    SELECT area_name, station_name FROM areas WHERE area_id = ${body.areaId}`;
  if (areas.length === 0) {
    return badRequest("Selected AreaId does not exist.");
  }
  const areaName = areas[0].area_name as string;
  const defaultStation = areas[0].station_name as string;

  const existing = await sql`
    SELECT COUNT(*)::int AS count FROM users WHERE clerk_user_id = ${clerkUserId}`;
  if (existing[0].count > 0) {
    return conflict("This Clerk user has already completed onboarding.");
  }

  // Enforce max 10 active Mukhbirs per area (Proposal FR-03)
  if (body.role === "Mukhbir") {
    const mukhbirs = await sql`
      SELECT COUNT(*)::int AS count FROM users
      WHERE area_id = ${body.areaId} AND role = 'Mukhbir' AND is_active = true`;
    if (mukhbirs[0].count >= 10) {
      return conflict(
        "This area has reached the maximum limit of 10 registered Mukhbirs."
      );
    }
  }

  try {
    const inserted = await sql`
      INSERT INTO users (clerk_user_id, area_id, full_name, cnic, phone, email, role)
      VALUES (${clerkUserId}, ${body.areaId}, ${body.fullName.trim()},
              ${body.cnic.trim()}, ${body.phone.trim()}, ${body.email.trim()},
              ${body.role})
      RETURNING user_id, created_at`;
    const userId = inserted[0].user_id as number;
    const createdAt = inserted[0].created_at;

    let officerStation: string | null = null;
    if (body.role === "PoliceOfficer") {
      officerStation = body.stationName?.trim() || defaultStation;
      await sql`
        INSERT INTO police_officers (user_id, area_id, badge_number, rank, station_name)
        VALUES (${userId}, ${body.areaId}, ${body.badgeNumber!.trim()},
                ${body.rank!.trim()}, ${officerStation})`;
    }

    return NextResponse.json(
      {
        userId,
        clerkUserId,
        areaId: body.areaId,
        areaName,
        stationName: officerStation ?? defaultStation,
        fullName: body.fullName.trim(),
        cnic: body.cnic.trim(),
        phone: body.phone.trim(),
        email: body.email.trim(),
        role: body.role,
        badgeNumber:
          body.role === "PoliceOfficer" ? body.badgeNumber!.trim() : null,
        rank: body.role === "PoliceOfficer" ? body.rank!.trim() : null,
        createdAt,
        dashboardSections: DASHBOARD_SECTIONS[body.role] ?? [],
      },
      { status: 201 }
    );
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "23505") {
      return conflict(
        "A record with this ClerkUserId or BadgeNumber already exists."
      );
    }
    throw error;
  }
}
