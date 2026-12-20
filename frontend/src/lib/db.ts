import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { hashPassword, verifyPassword } from "@/lib/staff-auth";

/**
 * Live database access (Neon Postgres, free tier) for the deployed app.
 * The ASP.NET Core API + SQL Server in /backend + /database remain the lab
 * implementation; these Next.js API routes mirror its endpoints
 * (GET /api/areas, GET /api/users/me, POST /api/users/onboarding) so the
 * Vercel deployment can run for real at $0.
 *
 * Stage 2 adds: crime categories, complaints (citizen -> Mukhbir witness
 * verification -> officer FIR registration / station visit), in-app
 * notifications, and seeded staff credentials (Mukhbir / Police Officer
 * accounts assigned by the higher authority — staff never sign up).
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
 * Seed one Mukhbir + one Police Officer account per area from env passwords.
 * Usernames: mukhbir.<area-slug> / officer.<area-slug>. If an env password
 * is unset, that role is not seeded (never hardcode passwords in this
 * public repo). Changing an env password rotates the seeded accounts'
 * password on next cold start.
 */
async function seedStaffAccounts(
  sql: NeonQueryFunction<false, false>
): Promise<void> {
  const mukhbirPassword = process.env.MUKHBIR_SEED_PASSWORD;
  const officerPassword = process.env.OFFICER_SEED_PASSWORD;
  if (!mukhbirPassword && !officerPassword) return;

  for (const [areaId, areaName, stationName, , slug] of SEED_AREAS) {
    const staff: Array<{
      username: string;
      password: string | undefined;
      role: "Mukhbir" | "PoliceOfficer";
      fullName: string;
    }> = [
      {
        username: `mukhbir.${slug}`,
        password: mukhbirPassword,
        role: "Mukhbir",
        fullName: `Mukhbir — ${areaName}`,
      },
      {
        username: `officer.${slug}`,
        password: officerPassword,
        role: "PoliceOfficer",
        fullName: `Police Officer — ${stationName}`,
      },
    ];

    for (const account of staff) {
      if (!account.password) continue;
      const clerkUserId = `staff:${account.username}`;
      const email = `${account.username}@staff.local`;
      const users = await sql`
        INSERT INTO users (clerk_user_id, area_id, full_name, email, role)
        VALUES (${clerkUserId}, ${areaId}, ${account.fullName}, ${email}, ${account.role})
        ON CONFLICT (clerk_user_id) DO UPDATE
          SET area_id = EXCLUDED.area_id,
              full_name = EXCLUDED.full_name,
              role = EXCLUDED.role,
              is_active = true
        RETURNING user_id`;
      const userId = users[0].user_id as number;

      if (account.role === "PoliceOfficer") {
        const badgeNumber = `OFF-${String(areaId).padStart(3, "0")}`;
        await sql`
          INSERT INTO police_officers (user_id, area_id, badge_number, rank, station_name)
          VALUES (${userId}, ${areaId}, ${badgeNumber}, 'Inspector', ${stationName})
          ON CONFLICT (user_id) DO UPDATE
            SET area_id = EXCLUDED.area_id,
                station_name = EXCLUDED.station_name,
                is_active = true`;
      }

      const existing = await sql`
        SELECT password_hash FROM staff_credentials
        WHERE username = ${account.username}`;
      if (
        existing.length === 0 ||
        !verifyPassword(account.password, existing[0].password_hash as string)
      ) {
        await sql`
          INSERT INTO staff_credentials (username, user_id, password_hash)
          VALUES (${account.username}, ${userId}, ${hashPassword(account.password)})
          ON CONFLICT (username) DO UPDATE
            SET user_id = EXCLUDED.user_id,
                password_hash = EXCLUDED.password_hash,
                updated_at = now()`;
      }
    }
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
    await sql`
      CREATE TABLE IF NOT EXISTS staff_credentials (
        username TEXT PRIMARY KEY,
        user_id INT NOT NULL UNIQUE REFERENCES users(user_id),
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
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
    await seedStaffAccounts(sql);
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
