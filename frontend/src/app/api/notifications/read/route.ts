import { NextResponse, connection } from "next/server";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";
import { getCurrentProfile } from "@/lib/server-auth";

/** Mark all of the current user's notifications as read. */
export async function POST() {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Database is not configured." },
      { status: 503 }
    );
  }
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }
  await ensureSchema();
  const sql = getSql();
  await sql`
    UPDATE notifications SET is_read = true
    WHERE user_id = ${profile.userId} AND is_read = false`;
  return NextResponse.json({ ok: true });
}
