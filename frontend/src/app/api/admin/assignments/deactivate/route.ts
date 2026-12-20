import { NextResponse, connection, type NextRequest } from "next/server";
import { isAdminConfigured, isAdminSession } from "@/lib/admin-auth";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";

export async function POST(request: NextRequest) {
  await connection();
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { message: "Admin is not configured. Set ADMIN_PASSWORD first." },
      { status: 503 }
    );
  }
  if (!(await isAdminSession())) {
    return NextResponse.json(
      { message: "Admin login required." },
      { status: 401 }
    );
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Database is not configured." },
      { status: 503 }
    );
  }
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = (body.email ?? "").trim().toLowerCase();
  if (!email) {
    return NextResponse.json({ message: "Email is required." }, { status: 400 });
  }
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT role FROM staff_assignments WHERE lower(email) = ${email}`;
  if (rows.length === 0) {
    return NextResponse.json(
      { message: "No assignment found for that email." },
      { status: 404 }
    );
  }
  if (rows[0].role === "Staff") {
    return NextResponse.json(
      {
        message:
          "The dual lab Staff account cannot be deactivated here; it is re-seeded automatically for lab testing.",
      },
      { status: 400 }
    );
  }
  await sql`
    UPDATE staff_assignments
    SET is_active = false, updated_at = now()
    WHERE lower(email) = ${email}`;
  return NextResponse.json({
    ok: true,
    message: `Assignment deactivated for ${email}. Staff queue access is removed; the Clerk account itself is untouched.`,
  });
}
