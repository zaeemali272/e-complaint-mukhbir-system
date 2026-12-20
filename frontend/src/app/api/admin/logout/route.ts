import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, adminCookieOptions } from "@/lib/admin-auth";

export async function POST() {
  await connection();
  (await cookies()).set(ADMIN_SESSION_COOKIE, "", {
    ...adminCookieOptions,
    maxAge: 0,
  });
  return NextResponse.json({ ok: true });
}
