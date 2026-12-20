import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Admin (higher-authority) session for /admin staff assignments.
 * Protected by the ADMIN_PASSWORD env var, checked server-side only.
 * There is deliberately NO default password: if ADMIN_PASSWORD is unset,
 * admin login is disabled and /admin explains the setup instead.
 * The session cookie is an HMAC of an expiry timestamp keyed by
 * ADMIN_PASSWORD, so it cannot be forged without the password and
 * changing the password invalidates all existing admin sessions.
 */

export const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_MS = 8 * 60 * 60 * 1000; // 8 hours

export function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

function sign(payload: string): string {
  return createHmac("sha256", process.env.ADMIN_PASSWORD ?? "")
    .update(payload)
    .digest("hex");
}

export function createAdminSessionToken(): string {
  const expiry = String(Date.now() + SESSION_MS);
  return `${expiry}.${sign(expiry)}`;
}

export function verifyAdminPassword(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || !candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isAdminSession(): Promise<boolean> {
  if (!isAdminConfigured()) return false;
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return false;
  const [expiry, signature] = token.split(".");
  if (!expiry || !signature) return false;
  if (Number(expiry) < Date.now()) return false;
  const expected = sign(expiry);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const adminCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_MS / 1000,
};
