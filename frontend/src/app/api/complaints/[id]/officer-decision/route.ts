import { NextResponse, connection, type NextRequest } from "next/server";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";
import { loadComplaint } from "@/lib/complaints-server";
import { notifyUsers } from "@/lib/notifications";
import { getCurrentProfile } from "@/lib/server-auth";

function json(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

/**
 * Police Officer actions on Mukhbir-verified complaints (own area only;
 * dual lab staff: any area):
 * - register_fir: VERIFIED -> FIR_REGISTERED with generated FIR number
 * - reject: VERIFIED -> REJECTED_BY_OFFICER
 * - schedule_visit: FIR_REGISTERED/VISIT_SCHEDULED -> VISIT_SCHEDULED
 *   with visit date/time + instructions for the citizen
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await connection();
  if (!isDatabaseConfigured()) return json("Database is not configured.", 503);
  const profile = await getCurrentProfile();
  if (!profile) return json("Authentication required.", 401);
  if (!profile.staffRoles?.includes("PoliceOfficer")) {
    return json("Only the area Police Officer can perform this action.", 403);
  }

  const { id } = await params;
  const complaintId = Number(id);
  if (!Number.isInteger(complaintId)) return json("Invalid complaint id.", 400);

  let body: {
    action?: string;
    remarks?: string;
    visitAt?: string;
    visitInstructions?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json("Invalid JSON body.", 400);
  }
  const remarks = body.remarks?.trim() ?? "";
  if (!["register_fir", "reject", "schedule_visit"].includes(body.action ?? "")) {
    return json("action must be 'register_fir', 'reject', or 'schedule_visit'.", 400);
  }
  if (body.action !== "schedule_visit" && (remarks.length < 3 || remarks.length > 1000)) {
    return json("Remarks are required (3–1000 characters).", 400);
  }

  await ensureSchema();
  const complaint = await loadComplaint(complaintId);
  if (!complaint) return json("Complaint not found.", 404);
  if (!profile.staffAllAreas && complaint.areaId !== profile.areaId) {
    return json("This complaint belongs to another area.", 403);
  }

  const sql = getSql();

  if (body.action === "schedule_visit") {
    if (
      complaint.status !== "FIR_REGISTERED" &&
      complaint.status !== "VISIT_SCHEDULED"
    ) {
      return json("Register the FIR before scheduling a station visit.", 409);
    }
    const visitAt = new Date(body.visitAt ?? "");
    if (Number.isNaN(visitAt.getTime()) || visitAt.getTime() < Date.now()) {
      return json("A future visit date/time is required.", 400);
    }
    const instructions = body.visitInstructions?.trim() ?? "";
    if (instructions.length < 3 || instructions.length > 1000) {
      return json("Visit instructions are required (3–1000 characters).", 400);
    }
    await sql`
      UPDATE complaints
      SET status = 'VISIT_SCHEDULED',
          visit_at = ${visitAt.toISOString()},
          visit_instructions = ${instructions},
          updated_at = now()
      WHERE complaint_id = ${complaintId}`;
    await notifyUsers(
      [complaint.complainantUserId],
      "VISIT_SCHEDULED",
      "Station visit scheduled",
      `For FIR ${complaint.firNumber ?? ""}, please visit ${complaint.stationName} on ${visitAt.toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}. Instructions: ${instructions}`,
      complaintId
    );
    return NextResponse.json(await loadComplaint(complaintId));
  }

  if (complaint.status !== "VERIFIED") {
    return json("Only Mukhbir-verified complaints can be decided here.", 409);
  }

  if (body.action === "reject") {
    await sql`
      UPDATE complaints
      SET status = 'REJECTED_BY_OFFICER',
          officer_user_id = ${profile.userId},
          officer_remarks = ${remarks},
          officer_decided_at = now(),
          updated_at = now()
      WHERE complaint_id = ${complaintId} AND status = 'VERIFIED'`;
    await notifyUsers(
      [complaint.complainantUserId],
      "OFFICER_REJECTED",
      "Complaint rejected by Police Officer",
      `Your complaint "${complaint.title}" was rejected at ${complaint.stationName}. Officer remarks: ${remarks}`,
      complaintId
    );
    return NextResponse.json(await loadComplaint(complaintId));
  }

  // register_fir
  const year = new Date().getFullYear();
  const firNumber = `FIR-${complaint.areaId}-${year}-${String(complaintId).padStart(6, "0")}`;
  await sql`
    UPDATE complaints
    SET status = 'FIR_REGISTERED',
        officer_user_id = ${profile.userId},
        officer_remarks = ${remarks},
        officer_decided_at = now(),
        fir_number = ${firNumber},
        fir_registered_at = now(),
        updated_at = now()
    WHERE complaint_id = ${complaintId} AND status = 'VERIFIED'`;
  await notifyUsers(
    [complaint.complainantUserId],
    "FIR_REGISTERED",
    "FIR registered",
    `FIR ${firNumber} has been registered at ${complaint.stationName} for your complaint "${complaint.title}". Officer remarks: ${remarks}`,
    complaintId
  );
  return NextResponse.json(await loadComplaint(complaintId));
}
