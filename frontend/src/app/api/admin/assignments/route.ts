import { NextResponse, connection, type NextRequest } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { isAdminConfigured, isAdminSession } from "@/lib/admin-auth";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";

/**
 * Higher-authority staff assignment (admin only).
 * POST creates the Clerk account (email + assigned password) via the Clerk
 * Backend API and upserts the staff_assignments row (role + precinct).
 * The staff member then signs in with password + email OTP and sees only
 * their assigned precinct queue. There is still no staff self sign-up.
 */

function json(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

async function guard(): Promise<NextResponse | null> {
  if (!isAdminConfigured()) {
    return json(
      "Admin is not configured. Set ADMIN_PASSWORD in frontend/.env.local (local) or Vercel env vars, then restart/redeploy.",
      503
    );
  }
  if (!(await isAdminSession())) return json("Admin login required.", 401);
  if (!isDatabaseConfigured()) return json("Database is not configured.", 503);
  return null;
}

export async function GET() {
  await connection();
  const denied = await guard();
  if (denied) return denied;
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT sa.assignment_id, sa.email, sa.role, sa.area_id, a.area_name,
           a.station_name, sa.full_name, sa.badge_number, sa.rank,
           sa.is_active, sa.updated_at
    FROM staff_assignments sa
    LEFT JOIN areas a ON sa.area_id = a.area_id
    ORDER BY sa.is_active DESC, sa.role, sa.email`;
  return NextResponse.json({
    assignments: rows.map((r) => ({
      assignmentId: r.assignment_id,
      email: r.email,
      role: r.role,
      areaId: r.area_id,
      areaName: r.area_name,
      stationName: r.station_name,
      fullName: r.full_name,
      badgeNumber: r.badge_number,
      rank: r.rank,
      isActive: r.is_active,
      updatedAt: r.updated_at,
    })),
  });
}

interface AssignBody {
  email?: string;
  password?: string;
  role?: string;
  areaId?: number;
  fullName?: string;
  badgeNumber?: string;
  rank?: string;
}

export async function POST(request: NextRequest) {
  await connection();
  const denied = await guard();
  if (denied) return denied;
  if (!process.env.CLERK_SECRET_KEY) {
    return json(
      "CLERK_SECRET_KEY is not configured on the server, so Clerk accounts cannot be created. Add it to frontend/.env.local (local) or Vercel env vars.",
      503
    );
  }

  const body = (await request.json().catch(() => ({}))) as AssignBody;
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const role = body.role;
  const fullName = (body.fullName ?? "").trim();
  const badgeNumber = (body.badgeNumber ?? "").trim() || null;
  const rank = (body.rank ?? "").trim() || null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json("Enter a valid staff email address.", 400);
  }
  if (password.length < 15) {
    return json(
      `Assigned password must be at least 15 characters (you entered ${password.length}).`,
      400
    );
  }
  if (role !== "Mukhbir" && role !== "PoliceOfficer") {
    return json("Role must be Mukhbir or PoliceOfficer.", 400);
  }
  if (!Number.isInteger(body.areaId)) {
    return json("Select the assigned precinct/area.", 400);
  }
  if (!fullName) return json("Enter the staff member's full name.", 400);
  if (role === "PoliceOfficer" && (!badgeNumber || !rank)) {
    return json("Police Officer assignment needs badge number and rank.", 400);
  }

  await ensureSchema();
  const sql = getSql();
  const area = await sql`
    SELECT area_name, station_name FROM areas WHERE area_id = ${body.areaId}`;
  if (area.length === 0) return json("Selected precinct does not exist.", 400);

  // 1) Clerk account: create, or fetch + reset password if it already exists.
  const [firstName, ...rest] = fullName.split(/\s+/);
  const lastName = rest.join(" ") || undefined;
  let clerkUserId: string;
  let existed = false;
  try {
    const client = await clerkClient();
    try {
      const user = await client.users.createUser({
        emailAddress: [email],
        password,
        firstName,
        lastName,
      });
      clerkUserId = user.id;
    } catch (createError) {
      const existing = await client.users.getUserList({
        emailAddress: [email],
      });
      const user = existing.data[0];
      if (!user) throw createError;
      existed = true;
      clerkUserId = user.id;
      await client.users.updateUser(user.id, { password, firstName, lastName });
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Clerk account creation failed.";
    return json(`Clerk: ${message}`, 502);
  }

  // 2) Authority assignment row (role + precinct). Re-assigning the same
  // email updates role/precinct and reactivates it.
  await sql`
    INSERT INTO staff_assignments
      (email, role, area_id, full_name, badge_number, rank)
    VALUES (${email}, ${role}, ${body.areaId}, ${fullName},
            ${role === "PoliceOfficer" ? badgeNumber : null},
            ${role === "PoliceOfficer" ? rank : null})
    ON CONFLICT (email) DO UPDATE
      SET role = EXCLUDED.role,
          area_id = EXCLUDED.area_id,
          full_name = EXCLUDED.full_name,
          badge_number = EXCLUDED.badge_number,
          rank = EXCLUDED.rank,
          is_active = true,
          updated_at = now()`;

  return NextResponse.json({
    ok: true,
    email,
    role,
    areaName: area[0].area_name,
    stationName: area[0].station_name,
    clerkUserId,
    clerkAccountExisted: existed,
    message: existed
      ? `Existing Clerk account found for ${email}; password reset to the assigned one and ${role} assignment saved for ${area[0].area_name}.`
      : `Clerk account created for ${email} and ${role} assignment saved for ${area[0].area_name}. They sign in with the assigned password, then email OTP.`,
  });
}
