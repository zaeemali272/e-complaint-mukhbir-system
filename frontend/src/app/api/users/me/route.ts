import { NextResponse, connection, type NextRequest } from "next/server";
import { isDatabaseConfigured } from "@/lib/db";
import {
  getAuthIdentity,
  loadProfileByClerkUserId,
  resolveClerkUserId,
} from "@/lib/server-auth";

/**
 * Current profile for either session kind:
 * staff cookie (Mukhbir / Police Officer) or Clerk citizen session.
 * 401 = no session, 404 = citizen session without onboarding profile.
 */
export async function GET(request: NextRequest) {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Database is not configured." },
      { status: 503 }
    );
  }

  let identity = await getAuthIdentity();
  if (!identity) {
    // Development-only fallback (no Clerk keys): caller-supplied id.
    const supplied =
      request.nextUrl.searchParams.get("clerkUserId") ??
      request.headers.get("x-clerk-user-id");
    const clerkUserId = await resolveClerkUserId(supplied);
    if (clerkUserId) identity = { kind: "clerk", clerkUserId };
  }
  if (!identity) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

  const profile = await loadProfileByClerkUserId(identity);
  if (!profile) {
    return NextResponse.json(
      { message: "User profile not found." },
      { status: 404 }
    );
  }
  return NextResponse.json(profile);
}
