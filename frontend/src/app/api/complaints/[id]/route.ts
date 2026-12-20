import { NextResponse, connection } from "next/server";
import { isDatabaseConfigured, ensureSchema } from "@/lib/db";
import {
  canAccessComplaint,
  loadComplaint,
} from "@/lib/complaints-server";
import { getCurrentProfile } from "@/lib/server-auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
  const { id } = await params;
  const complaintId = Number(id);
  if (!Number.isInteger(complaintId)) {
    return NextResponse.json({ message: "Invalid complaint id." }, { status: 400 });
  }
  await ensureSchema();
  const complaint = await loadComplaint(complaintId);
  if (!complaint) {
    return NextResponse.json({ message: "Complaint not found." }, { status: 404 });
  }
  if (!canAccessComplaint(profile, complaint)) {
    return NextResponse.json(
      { message: "You do not have access to this complaint." },
      { status: 403 }
    );
  }
  return NextResponse.json(complaint);
}
