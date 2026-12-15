import { NextResponse, connection, type NextRequest } from "next/server";
import {
  DASHBOARD_SECTIONS,
  ensureSchema,
  getSql,
  isDatabaseConfigured,
} from "@/lib/db";
import { resolveClerkUserId } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Database is not configured." },
      { status: 503 }
    );
  }
  const supplied =
    request.nextUrl.searchParams.get("clerkUserId") ??
    request.headers.get("x-clerk-user-id");
  const clerkUserId = await resolveClerkUserId(supplied);
  if (!clerkUserId) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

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
    WHERE u.clerk_user_id = ${clerkUserId} AND u.is_active = true`;

  if (rows.length === 0) {
    return NextResponse.json(
      { message: "User profile not found." },
      { status: 404 }
    );
  }
  const r = rows[0];
  return NextResponse.json({
    userId: r.user_id,
    clerkUserId: r.clerk_user_id,
    areaId: r.area_id,
    areaName: r.area_name,
    stationName: r.station_name,
    fullName: r.full_name,
    cnic: r.cnic ?? "",
    phone: r.phone ?? "",
    email: r.email,
    role: r.role,
    badgeNumber: r.badge_number,
    rank: r.rank,
    createdAt: r.created_at,
    dashboardSections: DASHBOARD_SECTIONS[r.role as string] ?? [],
  });
}
