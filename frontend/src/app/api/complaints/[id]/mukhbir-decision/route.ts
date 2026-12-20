import { NextResponse, connection, type NextRequest } from "next/server";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";
import { loadComplaint } from "@/lib/complaints-server";
import { notifyAreaRole, notifyUsers } from "@/lib/notifications";
import { getCurrentProfile } from "@/lib/server-auth";

function json(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

/**
 * Mukhbir (area witness) decision: approve -> VERIFIED (proceeds to the
 * police officer), reject -> REJECTED_BY_MUKHBIR. Own area only
 * (dual lab staff: any area).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await connection();
  if (!isDatabaseConfigured()) return json("Database is not configured.", 503);
  const profile = await getCurrentProfile();
  if (!profile) return json("Authentication required.", 401);
  if (!profile.staffRoles?.includes("Mukhbir")) {
    return json("Only the area Mukhbir can verify complaints.", 403);
  }

  const { id } = await params;
  const complaintId = Number(id);
  if (!Number.isInteger(complaintId)) return json("Invalid complaint id.", 400);

  let body: { decision?: string; remarks?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json("Invalid JSON body.", 400);
  }
  const remarks = body.remarks?.trim() ?? "";
  if (body.decision !== "approve" && body.decision !== "reject") {
    return json("decision must be 'approve' or 'reject'.", 400);
  }
  if (remarks.length < 3 || remarks.length > 1000) {
    return json("Remarks are required (3–1000 characters).", 400);
  }

  await ensureSchema();
  const complaint = await loadComplaint(complaintId);
  if (!complaint) return json("Complaint not found.", 404);
  if (!profile.staffAllAreas && complaint.areaId !== profile.areaId) {
    return json("This complaint belongs to another area.", 403);
  }
  if (complaint.status !== "PENDING_MUKHBIR") {
    return json("This complaint has already been decided by the Mukhbir.", 409);
  }

  const approved = body.decision === "approve";
  const sql = getSql();
  await sql`
    UPDATE complaints
    SET status = ${approved ? "VERIFIED" : "REJECTED_BY_MUKHBIR"},
        mukhbir_user_id = ${profile.userId},
        mukhbir_remarks = ${remarks},
        mukhbir_decided_at = now(),
        updated_at = now()
    WHERE complaint_id = ${complaintId} AND status = 'PENDING_MUKHBIR'`;

  await notifyUsers(
    [complaint.complainantUserId],
    approved ? "MUKHBIR_VERIFIED" : "MUKHBIR_REJECTED",
    approved ? "Complaint verified by Mukhbir" : "Complaint rejected by Mukhbir",
    approved
      ? `Your complaint "${complaint.title}" was verified and sent to ${complaint.stationName} for FIR registration. Mukhbir remarks: ${remarks}`
      : `Your complaint "${complaint.title}" was rejected at witness verification. Mukhbir remarks: ${remarks}`,
    complaintId
  );
  if (approved) {
    await notifyAreaRole(
      complaint.areaId,
      "PoliceOfficer",
      "COMPLAINT_VERIFIED",
      "Verified complaint awaiting FIR",
      `Complaint "${complaint.title}" in ${complaint.areaName} was verified by the Mukhbir and is ready for FIR registration.`,
      complaintId
    );
  }

  return NextResponse.json(await loadComplaint(complaintId));
}
