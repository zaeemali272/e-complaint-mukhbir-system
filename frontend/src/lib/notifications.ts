import { getSql } from "@/lib/db";
import type { UserRole } from "@/types/user";

/** In-app notifications (no email). Best-effort: never fail the main action. */

export async function notifyUsers(
  userIds: number[],
  type: string,
  title: string,
  message: string,
  complaintId?: number
): Promise<void> {
  const unique = [...new Set(userIds)].filter((id) => Number.isFinite(id));
  if (unique.length === 0) return;
  try {
    const sql = getSql();
    for (const userId of unique) {
      await sql`
        INSERT INTO notifications (user_id, type, title, message, complaint_id)
        VALUES (${userId}, ${type}, ${title}, ${message}, ${complaintId ?? null})`;
    }
  } catch {
    // Notification failure must not roll back the complaint action.
  }
}

export async function notifyAreaRole(
  areaId: number,
  role: UserRole,
  type: string,
  title: string,
  message: string,
  complaintId?: number
): Promise<void> {
  try {
    const sql = getSql();
    // Area staff for the role, plus the dual lab staff account
    // (staff_assignments role 'Staff', all areas) matched by email.
    const rows = await sql`
      SELECT u.user_id FROM users u
      WHERE u.is_active = true AND (
        (u.area_id = ${areaId} AND u.role = ${role})
        OR EXISTS (
          SELECT 1 FROM staff_assignments sa
          WHERE sa.is_active = true AND sa.role = 'Staff'
            AND lower(sa.email) = lower(u.email)
        )
      )`;
    await notifyUsers(
      rows.map((r) => r.user_id as number),
      type,
      title,
      message,
      complaintId
    );
  } catch {
    // Best-effort only.
  }
}
