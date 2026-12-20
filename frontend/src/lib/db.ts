import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * Live database access (Neon Postgres, free tier) for the deployed app.
 * The ASP.NET Core API + SQL Server in /backend + /database remain the lab
 * implementation; these Next.js API routes mirror its endpoints
 * (GET /api/areas, GET /api/users/me, POST /api/users/onboarding) so the
 * Vercel deployment can run for real at $0.
 *
 * Stage 2 adds: crime categories, complaints (citizen -> Mukhbir witness
 * verification -> officer FIR registration / station visit), in-app
 * notifications, and staff assignments (one authority-assigned email holding Mukhbir +
 * Police Officer access for lab testing; staff sign in with email OTP and
 * never self-register a role).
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

export const SEED_AREAS = [
  [1, "Samanabad", "PS Samanabad", "Main Boulevard, Samanabad, Lahore", "samanabad"],
  [2, "Gulberg", "PS Gulberg", "Main Market Road, Gulberg II, Lahore", "gulberg"],
  [3, "Model Town", "PS Model Town", "C-Block Commercial Area, Model Town, Lahore", "model-town"],
  [4, "Johar Town", "PS Johar Town", "G-1 Market, Johar Town, Lahore", "johar-town"],
  [5, "Garhi Shahu", "PS Garhi Shahu", "Allama Iqbal Road, Garhi Shahu, Lahore", "garhi-shahu"],
  [6, "Iqbal Town", "PS Iqbal Town", "Moon Market, Allama Iqbal Town, Lahore", "iqbal-town"],
] as const;

const SEED_CATEGORIES = [
  [1, "Theft", "Stolen property, snatching, or burglary"],
  [2, "Robbery", "Property taken by force or threat"],
  [3, "Assault", "Physical attack or injury"],
  [4, "Harassment", "Threats, stalking, or intimidation"],
  [5, "Fraud", "Cheating, forgery, or financial deception"],
  [6, "Property Damage", "Damage to home, vehicle, or belongings"],
  [7, "Missing Person", "A person who cannot be located"],
  [8, "Other", "Any other incident"],
] as const;

/**
 * Staff assignments: the higher authority assigns an email in the
 * staff_assignments table (and the account itself in Clerk). There is NO
 * staff sign-up and no staff password: the assigned person signs in with
 * that email via Clerk OTP (or Google) and staff access is applied
 * automatically (see server-auth.ts).
 *
 * Lab setup (2026-12-20): a single assigned email,
 * zaeemali272@gmail.com, holds BOTH Mukhbir and Police Officer access
 * (role 'Staff', all areas) for university lab testing, since no official
 * government emails are available. The earlier per-area plus-alias demo
 * assignments are deactivated by migration below and never re-seeded.
 * For a real deployment the authority would insert one row per employee
 * with their official email, role ('Mukhbir'/'PoliceOfficer') and area.
 */
export interface StaffAssignmentSeed {
  email: string;
  role: "Mukhbir" | "PoliceOfficer" | "Staff";
  areaId: number | null;
  fullName: string;
  badgeNumber: string | null;
  rank: string | null;
}

export const STAFF_ASSIGNMENT_SEEDS: StaffAssignmentSeed[] = [
  {
    email: "zaeemali272@gmail.com",
    role: "Staff",
    areaId: null, // dual Mukhbir + Police Officer, all areas (lab testing)
    fullName: "Mukhbir & Police Officer (Lab)",
    badgeNumber: "LAB-001",
    rank: "Inspector",
  },
];

async function seedStaffAssignments(
  sql: NeonQueryFunction<false, false>
): Promise<void> {
  // Retire the old per-area plus-alias demo assignments (2026-12-20):
  // staff access is now the single assigned email above.
  await sql`
    UPDATE staff_assignments
    SET is_active = false, updated_at = now()
    WHERE lower(email) LIKE 'zaeemali272+%@gmail.com' AND is_active = true`;
  for (const a of STAFF_ASSIGNMENT_SEEDS) {
    await sql`
      INSERT INTO staff_assignments
        (email, role, area_id, full_name, badge_number, rank)
      VALUES (${a.email}, ${a.role}, ${a.areaId}, ${a.fullName},
              ${a.badgeNumber}, ${a.rank})
      ON CONFLICT (email) DO UPDATE
        SET role = EXCLUDED.role,
            area_id = EXCLUDED.area_id,
            full_name = EXCLUDED.full_name,
            badge_number = EXCLUDED.badge_number,
            rank = EXCLUDED.rank,
            is_active = true,
            updated_at = now()`;
  }
}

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
    // Legacy username/password staff table (Stage 2). Dormant since staff
    // moved to assigned-email OTP; kept so existing rows are not dropped.
    await sql`
      CREATE TABLE IF NOT EXISTS staff_credentials (
        username TEXT PRIMARY KEY,
        user_id INT NOT NULL UNIQUE REFERENCES users(user_id),
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS staff_assignments (
        assignment_id SERIAL PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        role TEXT NOT NULL CHECK (role IN ('Mukhbir','PoliceOfficer','Staff')),
        area_id INT REFERENCES areas(area_id),
        full_name TEXT NOT NULL,
        badge_number TEXT,
        rank TEXT,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    // Migration: allow dual 'Staff' assignments (all areas, area_id NULL)
    // on databases created before 2026-12-20.
    await sql`
      ALTER TABLE staff_assignments
        DROP CONSTRAINT IF EXISTS staff_assignments_role_check`;
    await sql`
      ALTER TABLE staff_assignments
        ADD CONSTRAINT staff_assignments_role_check
        CHECK (role IN ('Mukhbir','PoliceOfficer','Staff'))`;
    await sql`
      ALTER TABLE staff_assignments ALTER COLUMN area_id DROP NOT NULL`;
    await sql`
      CREATE TABLE IF NOT EXISTS crime_categories (
        category_id INT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS complaints (
        complaint_id SERIAL PRIMARY KEY,
        complainant_user_id INT NOT NULL REFERENCES users(user_id),
        area_id INT NOT NULL REFERENCES areas(area_id),
        category_id INT NOT NULL REFERENCES crime_categories(category_id),
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        incident_location TEXT NOT NULL,
        incident_at TIMESTAMPTZ NOT NULL,
        evidence_note TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING_MUKHBIR' CHECK (status IN (
          'PENDING_MUKHBIR','VERIFIED','REJECTED_BY_MUKHBIR',
          'FIR_REGISTERED','REJECTED_BY_OFFICER','VISIT_SCHEDULED')),
        mukhbir_user_id INT REFERENCES users(user_id),
        mukhbir_remarks TEXT,
        mukhbir_decided_at TIMESTAMPTZ,
        officer_user_id INT REFERENCES users(user_id),
        officer_remarks TEXT,
        officer_decided_at TIMESTAMPTZ,
        fir_number TEXT UNIQUE,
        fir_registered_at TIMESTAMPTZ,
        visit_at TIMESTAMPTZ,
        visit_instructions TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE TABLE IF NOT EXISTS notifications (
        notification_id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(user_id),
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        complaint_id INT REFERENCES complaints(complaint_id),
        is_read BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_complaints_area_status
        ON complaints (area_id, status)`;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_complaints_complainant
        ON complaints (complainant_user_id)`;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_notifications_user
        ON notifications (user_id, is_read, created_at DESC)`;

    for (const [id, name, station, address] of SEED_AREAS) {
      await sql`
        INSERT INTO areas (area_id, area_name, station_name, station_address)
        VALUES (${id}, ${name}, ${station}, ${address})
        ON CONFLICT (area_id) DO NOTHING`;
    }
    for (const [id, name, description] of SEED_CATEGORIES) {
      await sql`
        INSERT INTO crime_categories (category_id, name, description)
        VALUES (${id}, ${name}, ${description})
        ON CONFLICT (category_id) DO NOTHING`;
    }
    await seedStaffAssignments(sql);
  })();
  return schemaReady;
}

export const DASHBOARD_SECTIONS: Record<string, string[]> = {
  Complainant: ["Register Complaint", "My Complaints & Live Tracking"],
  Mukhbir: ["Area Verification Queue", "Verification Decision History"],
  PoliceOfficer: [
    "Verified Complaints & FIR Registration",
    "Station Visit Scheduling",
  ],
};
