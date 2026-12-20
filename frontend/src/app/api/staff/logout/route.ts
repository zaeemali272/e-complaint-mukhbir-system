import { NextResponse, connection } from "next/server";
import { STAFF_SESSION_COOKIE } from "@/lib/staff-auth";

export async function POST() {
  await connection();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(STAFF_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
