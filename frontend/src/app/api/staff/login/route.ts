import { NextResponse, connection, type NextRequest } from "next/server";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";
import {
  loadProfileByClerkUserId,
} from "@/lib/server-auth";
import {
  STAFF_SESSION_COOKIE,
  createStaffSessionToken,
  staffSessionCookieOptions,
  verifyPassword,
} from "@/lib/staff-auth";

/**
 * Staff login with assigned credentials (Mukhbir / Police Officer).
 * There is no staff sign-up; accounts are seeded by the higher authority
 * from MUKHBIR_SEED_PASSWORD / OFFICER_SEED_PASSWORD (see lib/db.ts).
 */
export async function POST(request: NextRequest) {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Database is not configured." },
      { status: 503 }
    );
  }

  let body: { username?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ message: "Invalid JSON body." }, { status: 400 });
  }
  const username = body.username?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (!username || !password) {
    return NextResponse.json(
      { message: "Username and password are required." },
      { status: 400 }
    );
  }

  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT password_hash FROM staff_credentials WHERE username = ${username}`;
  if (
    rows.length === 0 ||
    !verifyPassword(password, rows[0].password_hash as string)
  ) {
    return NextResponse.json(
      { message: "Invalid username or password." },
      { status: 401 }
    );
  }

  const profile = await loadProfileByClerkUserId({
    kind: "staff",
    clerkUserId: `staff:${username}`,
    username,
  });
  if (!profile) {
    return NextResponse.json(
      { message: "Staff account is not active." },
      { status: 401 }
    );
  }

  const response = NextResponse.json(profile);
  response.cookies.set(
    STAFF_SESSION_COOKIE,
    createStaffSessionToken(username),
    staffSessionCookieOptions()
  );
  return response;
}
