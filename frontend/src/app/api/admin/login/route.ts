import { NextResponse, connection, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  adminCookieOptions,
  createAdminSessionToken,
  isAdminConfigured,
  verifyAdminPassword,
} from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  await connection();
  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        message:
          "Admin is not configured. Set ADMIN_PASSWORD in frontend/.env.local (local) or Vercel env vars, then restart/redeploy.",
      },
      { status: 503 }
    );
  }
  const body = (await request.json().catch(() => ({}))) as {
    password?: string;
  };
  if (!verifyAdminPassword(body.password ?? "")) {
    return NextResponse.json(
      { message: "Incorrect admin password." },
      { status: 401 }
    );
  }
  (await cookies()).set(
    ADMIN_SESSION_COOKIE,
    createAdminSessionToken(),
    adminCookieOptions
  );
  return NextResponse.json({ ok: true });
}
