import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * Live database access (Neon Postgres, free tier) for the deployed app.
 * The ASP.NET Core API + SQL Server in /backend + /database remain the lab
 * implementation; these Next.js API routes mirror its endpoints
 * (GET /api/areas, GET /api/users/me, POST /api/users/onboarding) so the
 * Vercel deployment can run for real at $0.
 */

let sqlClient: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getSql(): NeonQueryFunction<false, false> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }
  sqlClient ??= neon(process.env.DATABASE_URL);
  return sqlClient;
}

const SEED_AREAS = [
  [1, "Samanabad", "PS Samanabad", "Main Boulevard, Samanabad, Lahore"],
  [2, "Gulberg", "PS Gulberg", "Main Market Road, Gulberg II, Lahore"],
  [3, "Model Town", "PS Model Town", "C-Block Commercial Area, Model Town, Lahore"],
  [4, "Johar Town", "PS Johar Town", "G-1 Market, Johar Town, Lahore"],
  [5, "Garhi Shahu", "PS Garhi Shahu", "Allama Iqbal Road, Garhi Shahu, Lahore"],
  [6, "Iqbal Town", "PS Iqbal Town", "Moon Market, Allama Iqbal Town, Lahore"],
] as const;

/** Idempotent schema + seed, run once per server cold start. */
export function ensureSchema(): Promise<void> {
  schemaReady ??= (async () => {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS areas (
        area_id INT PRIMARY KEY,
        area_name TEXT NOT NULL UNIQUE,
        station_name TEXT NOT NULL,
        station_address TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        user_id SERIAL PRIMARY KEY,
        clerk_user_id TEXT NOT NULL UNIQUE,
        area_id INT REFERENCES areas(area_id),
        full_name TEXT NOT NULL,
        cnic TEXT,
        phone TEXT,
        email TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('Complainant','Mukhbir','PoliceOfficer')),
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS police_officers (
        officer_id SERIAL PRIMARY KEY,
        user_id INT NOT NULL UNIQUE REFERENCES users(user_id),
        area_id INT REFERENCES areas(area_id),
        badge_number TEXT NOT NULL UNIQUE,
        rank TEXT NOT NULL,
        station_name TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    for (const [id, name, station, address] of SEED_AREAS) {
      await sql`
        INSERT INTO areas (area_id, area_name, station_name, station_address)
        VALUES (${id}, ${name}, ${station}, ${address})
        ON CONFLICT (area_id) DO NOTHING`;
    }
  })();
  return schemaReady;
}

export const DASHBOARD_SECTIONS: Record<string, string[]> = {
  Complainant: ["Guided Chat Complaint Intake", "My Complaints & Live Tracking"],
  Mukhbir: ["Area-Filtered Verification Queue", "Verification Decision History"],
  PoliceOfficer: [
    "Verified Complaints & FIR Registration",
    "Station Visit Scheduling & Reminders",
  ],
};
