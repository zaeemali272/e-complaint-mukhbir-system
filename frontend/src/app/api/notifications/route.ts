import { NextResponse, connection } from "next/server";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";
import { getCurrentProfile } from "@/lib/server-auth";

export async function GET() {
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
  const rows = await sql`
    SELECT notification_id, type, title, message, complaint_id, is_read, created_at
    FROM notifications
    WHERE user_id = ${profile.userId}
    ORDER BY created_at DESC
    LIMIT 50`;
  return NextResponse.json(
    rows.map((r) => ({
      notificationId: r.notification_id,
      type: r.type,
      title: r.title,
      message: r.message,
      complaintId: r.complaint_id,
      isRead: r.is_read,
      createdAt: r.created_at,
    }))
  );
}
