import { getSql } from "@/lib/db";
import type { CurrentProfile } from "@/lib/server-auth";
import type { Complaint, ComplaintStatus } from "@/types/complaint";

type Row = Record<string, unknown>;

export function mapComplaintRow(r: Row): Complaint {
  return {
    complaintId: r.complaint_id as number,
    complainantUserId: r.complainant_user_id as number,
    complainantName: (r.complainant_name as string | null) ?? null,
    areaId: r.area_id as number,
    areaName: r.area_name as string,
    stationName: r.station_name as string,
    categoryId: r.category_id as number,
    categoryName: r.category_name as string,
    title: r.title as string,
    description: r.description as string,
    incidentLocation: r.incident_location as string,
    incidentAt: r.incident_at as string,
    evidenceNote: (r.evidence_note as string | null) ?? null,
    status: r.status as ComplaintStatus,
    mukhbirRemarks: (r.mukhbir_remarks as string | null) ?? null,
    mukhbirDecidedAt: (r.mukhbir_decided_at as string | null) ?? null,
    officerRemarks: (r.officer_remarks as string | null) ?? null,
    officerDecidedAt: (r.officer_decided_at as string | null) ?? null,
    firNumber: (r.fir_number as string | null) ?? null,
    firRegisteredAt: (r.fir_registered_at as string | null) ?? null,
    visitAt: (r.visit_at as string | null) ?? null,
    visitInstructions: (r.visit_instructions as string | null) ?? null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string,
  };
}

const COMPLAINT_SELECT = `
  SELECT c.*, a.area_name, a.station_name, cat.name AS category_name,
         u.full_name AS complainant_name
  FROM complaints c
  JOIN areas a ON c.area_id = a.area_id
  JOIN crime_categories cat ON c.category_id = cat.category_id
  JOIN users u ON c.complainant_user_id = u.user_id`;

/**
 * Role/area scoping, enforced server-side on every read and action:
 * - Complainant: only own complaints.
 * - Mukhbir: only own-area complaints (verification queue + history).
 * - PoliceOfficer: only own-area complaints that passed Mukhbir
 *   verification (VERIFIED onwards).
 * - Dual lab staff (staffAllAreas): every complaint, every area.
 */
export function canAccessComplaint(
  profile: CurrentProfile,
  complaint: Complaint
): boolean {
  if (profile.staffAllAreas) return true;
  if (profile.role === "Complainant") {
    return complaint.complainantUserId === profile.userId;
  }
  if (profile.role === "Mukhbir") {
    return complaint.areaId === profile.areaId;
  }
  if (profile.role === "PoliceOfficer") {
    return (
      complaint.areaId === profile.areaId &&
      complaint.status !== "PENDING_MUKHBIR" &&
      complaint.status !== "REJECTED_BY_MUKHBIR"
    );
  }
  return false;
}

export async function loadComplaint(
  complaintId: number
): Promise<Complaint | null> {
  const sql = getSql();
  const rows = await sql.query(`${COMPLAINT_SELECT} WHERE c.complaint_id = $1`, [
    complaintId,
  ]);
  if (rows.length === 0) return null;
  return mapComplaintRow(rows[0] as Row);
}

export async function listComplaintsForProfile(
  profile: CurrentProfile
): Promise<Complaint[]> {
  const sql = getSql();
  let rows: Row[];
  if (profile.staffAllAreas) {
    rows = (await sql.query(
      `${COMPLAINT_SELECT} ORDER BY
         CASE WHEN c.status = 'PENDING_MUKHBIR' THEN 0
              WHEN c.status = 'VERIFIED' THEN 1 ELSE 2 END,
         c.created_at DESC`,
      []
    )) as Row[];
  } else if (profile.role === "Complainant") {
    rows = (await sql.query(
      `${COMPLAINT_SELECT} WHERE c.complainant_user_id = $1 ORDER BY c.created_at DESC`,
      [profile.userId]
    )) as Row[];
  } else if (profile.role === "Mukhbir") {
    rows = (await sql.query(
      `${COMPLAINT_SELECT} WHERE c.area_id = $1 ORDER BY
         CASE WHEN c.status = 'PENDING_MUKHBIR' THEN 0 ELSE 1 END,
         c.created_at DESC`,
      [profile.areaId]
    )) as Row[];
  } else {
    rows = (await sql.query(
      `${COMPLAINT_SELECT} WHERE c.area_id = $1
         AND c.status NOT IN ('PENDING_MUKHBIR','REJECTED_BY_MUKHBIR')
       ORDER BY CASE WHEN c.status = 'VERIFIED' THEN 0 ELSE 1 END,
         c.created_at DESC`,
      [profile.areaId]
    )) as Row[];
  }
  return rows.map(mapComplaintRow);
}
