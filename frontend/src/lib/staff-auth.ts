import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

/**
 * Staff (Mukhbir / Police Officer) credential auth.
 *
 * Staff do not sign up. The higher authority assigns each Mukhbir and
 * officer a fixed username + password (seeded from environment variables,
 * see db.ts). Clerk password sign-in is disabled globally, so staff login
 * is implemented here: scrypt-hashed passwords in Postgres and an
 * HMAC-signed, httpOnly session cookie.
 */

export const STAFF_SESSION_COOKIE = "staff_session";
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return (
    actual.length === expected.length && timingSafeEqual(actual, expected)
  );
}

function sessionSecret(): string {
  if (process.env.STAFF_SESSION_SECRET) return process.env.STAFF_SESSION_SECRET;
  // Derive from DATABASE_URL so no extra secret has to be configured.
  // Rotating DATABASE_URL (or setting STAFF_SESSION_SECRET) invalidates
  // existing staff sessions.
  return createHash("sha256")
    .update(process.env.DATABASE_URL ?? "staff-session-dev-secret")
    .digest("hex");
}

interface StaffSessionPayload {
  username: string;
  exp: number;
}

export function createStaffSessionToken(username: string): string {
  const payload: StaffSessionPayload = {
    username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", sessionSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${signature}`;
}

export function parseStaffSessionToken(
  token: string | undefined | null
): string | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = createHmac("sha256", sessionSecret())
    .update(body)
    .digest("base64url");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as StaffSessionPayload;
    if (!payload.username || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload.username;
  } catch {
    return null;
  }
}

export function staffSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
