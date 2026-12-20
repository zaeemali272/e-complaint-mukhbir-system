import { NextResponse, connection, type NextRequest } from "next/server";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";
import {
  listComplaintsForProfile,
  loadComplaint,
} from "@/lib/complaints-server";
import { notifyAreaRole } from "@/lib/notifications";
import { getCurrentProfile } from "@/lib/server-auth";
import type { CreateComplaintPayload } from "@/types/complaint";

function json(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

/** Role-scoped complaint list (citizen: own; staff: own area queue). */
export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) return json("Database is not configured.", 503);
  const profile = await getCurrentProfile();
  if (!profile) return json("Authentication required.", 401);
  await ensureSchema();
  return NextResponse.json(await listComplaintsForProfile(profile));
}

/**
 * Citizen registers a complaint in their assigned precinct. The precinct
 * always comes from the server-side profile, never from the request body,
 * so it cannot be changed by the client. It routes to that precinct's
 * Mukhbir (witness) first: status PENDING_MUKHBIR.
 */
export async function POST(request: NextRequest) {
  await connection();
  if (!isDatabaseConfigured()) return json("Database is not configured.", 503);
  const profile = await getCurrentProfile();
  if (!profile) return json("Authentication required.", 401);
  if (profile.role !== "Complainant" && !profile.isStaff) {
    return json("Only citizens can register complaints.", 403);
  }

  let body: CreateComplaintPayload;
  try {
    body = (await request.json()) as CreateComplaintPayload;
  } catch {
    return json("Invalid JSON body.", 400);
  }

  const title = body.title?.trim() ?? "";
  const description = body.description?.trim() ?? "";
  const incidentLocation = body.incidentLocation?.trim() ?? "";
  const evidenceNote = body.evidenceNote?.trim() || null;
  if (title.length < 5 || title.length > 160) {
    return json("Title must be between 5 and 160 characters.", 400);
  }
  if (description.length < 20 || description.length > 4000) {
    return json("Description must be between 20 and 4000 characters.", 400);
  }
  if (!incidentLocation || incidentLocation.length > 300) {
    return json("Incident location is required (max 300 characters).", 400);
  }
  if (evidenceNote && evidenceNote.length > 500) {
    return json("Evidence note must be at most 500 characters.", 400);
  }
  if (!Number.isInteger(body.categoryId)) {
    return json("categoryId is required.", 400);
  }
  const areaId = profile.areaId;
  const incidentAt = new Date(body.incidentAt);
  if (Number.isNaN(incidentAt.getTime())) {
    return json("A valid incident date/time is required.", 400);
  }
  if (incidentAt.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    return json("Incident date/time cannot be in the future.", 400);
  }

  await ensureSchema();
  const sql = getSql();
  const area = await sql`
    SELECT area_name FROM areas WHERE area_id = ${areaId}`;
  if (area.length === 0) return json("Assigned precinct does not exist.", 400);
  const category = await sql`
    SELECT name FROM crime_categories WHERE category_id = ${body.categoryId}`;
  if (category.length === 0) return json("Selected category does not exist.", 400);

  const inserted = await sql`
    INSERT INTO complaints
      (complainant_user_id, area_id, category_id, title, description,
       incident_location, incident_at, evidence_note, status)
    VALUES (${profile.userId}, ${areaId}, ${body.categoryId}, ${title},
            ${description}, ${incidentLocation}, ${incidentAt.toISOString()},
            ${evidenceNote}, 'PENDING_MUKHBIR')
    RETURNING complaint_id`;
  const complaintId = inserted[0].complaint_id as number;

  await notifyAreaRole(
    areaId,
    "Mukhbir",
    "COMPLAINT_FILED",
    "New complaint awaiting verification",
    `A ${category[0].name as string} complaint "${title}" was filed in ${area[0].area_name as string} and needs your witness verification.`,
    complaintId
  );

  const complaint = await loadComplaint(complaintId);
  return NextResponse.json(complaint, { status: 201 });
}
