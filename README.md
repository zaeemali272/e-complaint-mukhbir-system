# E-Complaint & Mukhbir System

A web-based E-Complaint and Mukhbir authentication/management system developed for an Object-Oriented Programming and Database Systems lab project.

## Tech Stack
- **Frontend:** Next.js (React)
- **Backend:** ASP.NET Core Web API (C#)
- **Authentication:** Clerk
- **Database:** Microsoft SQL Server (`EComplaintMukhbirDb`)

## Repository Structure
- `database/` — SQL schema (`schema.sql`), stored procedures, triggers, and sample seed data
- `backend/EComplaint.Api/` — ASP.NET Core Web API, connection factory, repositories, and endpoints
- `frontend/` — Next.js web application

## Database Schema
Normalized relational schema (`EComplaintMukhbirDb`) comprising 10 tables:
- `Areas`
- `Users`
- `PoliceOfficers`
- `CrimeCategories`
- `Complaints`
- `ComplaintEvidence`
- `MukhbirNotifications`
- `FIRS`
- `CaseSchedules`
- `CaseReminders`

## Local Setup & Running the Backend
1. Ensure SQL Server is running and `EComplaintMukhbirDb` is created using `database/schema.sql`.
2. Configure your local SQL Server connection string in `backend/EComplaint.Api/appsettings.Development.json` (kept local/unstaged).
3. Run the API:
   ```powershell
   dotnet run --project backend\EComplaint.Api\EComplaint.Api.csproj   ```
   The API listens on `http://localhost:5068` (see `Properties/launchSettings.json`).
   Check it with `GET /health`, `GET /api/areas`, `GET /api/users/me`, `POST /api/users/onboarding`.

## Local Setup & Running the Frontend
```bash
cd frontend
cp .env.example .env.local   # fill in Clerk keys + API URL, or leave blank for demo mode
npm install
npm run dev                  # http://localhost:3000
```
- With no Clerk keys and no reachable backend, the app runs in **demo mode**:
  demo sign-in session, mock areas, and onboarding saved to local storage.
- With the backend running, set `NEXT_PUBLIC_API_BASE_URL=http://localhost:5068`
  (this is also the dev default when unset) and add your Clerk keys to use live auth.

## Deploying to Vercel (live, free)
The live deployment runs entirely free: Next.js on Vercel, Clerk email-OTP
authentication for citizens, assigned username/password credentials for
staff, and Neon Postgres. Schema + seeds (areas, crime categories, staff
accounts) are created idempotently on first request (`frontend/src/lib/db.ts`).
The ASP.NET Core + SQL Server implementation in `backend/` + `database/`
remains the lab version and can still be used locally by setting
`NEXT_PUBLIC_API_BASE_URL`.

### Stage 2 — Online FIR flow
- **Citizens** sign up and log in with an email OTP code (Clerk). Public
  sign-up is citizens only; onboarding always creates a Complainant profile.
- **Mukhbir / Police Officer** accounts are assigned by the higher authority
  (no sign-up). One account per area is seeded from env passwords:
  `mukhbir.<area>` / `officer.<area>` for samanabad, gulberg, model-town,
  johar-town, garhi-shahu, iqbal-town. Staff sign in at `/staff-login`
  (scrypt-hashed passwords, signed httpOnly session cookie).
- **Complaint flow:** citizen registers a complaint for an area
  (`PENDING_MUKHBIR`) → that area's Mukhbir, as witness, approves
  (`VERIFIED`) or rejects (`REJECTED_BY_MUKHBIR`) with remarks → that area's
  Police Officer registers the FIR (`FIR_REGISTERED`, number
  `FIR-<areaId>-<year>-<id>`), rejects (`REJECTED_BY_OFFICER`), and schedules
  the station visit (`VISIT_SCHEDULED`). Citizens track status, remarks, FIR
  number, and visit schedule; in-app notifications fire at each step.
  Area scoping is enforced server-side on every read and action.
- New API routes: `POST /api/staff/login`, `POST /api/staff/logout`,
  `GET /api/categories`, `GET|POST /api/complaints`,
  `GET /api/complaints/[id]`,
  `POST /api/complaints/[id]/mukhbir-decision`,
  `POST /api/complaints/[id]/officer-decision`,
  `GET /api/notifications`, `POST /api/notifications/read`.
  (The ASP.NET lab API does not implement these Stage 2 endpoints yet.)

1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Environment variables (see `frontend/.env.example`):
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` — Clerk app keys
     (email verification code / OTP enabled in the Clerk dashboard).
   - `DATABASE_URL` — Neon Postgres connection string.
   - `NEXT_PUBLIC_ENABLE_DEMO_MODE=false` — real mode, no mock fallback.
   - `NEXT_PUBLIC_API_BASE_URL` — leave unset on Vercel (built-in API routes).
   - `MUKHBIR_SEED_PASSWORD` / `OFFICER_SEED_PASSWORD` — seed passwords for
     the assigned staff accounts (required for staff login; see
     `frontend/.env.example` for the username list).
   - `STAFF_SESSION_SECRET` — optional; derived from `DATABASE_URL` if unset.
3. Deploy. Citizens sign in with an email OTP code; staff sign in at
   `/staff-login` with their assigned username and password.
