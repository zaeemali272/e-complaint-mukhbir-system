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
   Then run `database/stage2_migration.sql` once for the Stage 2 flow
   (additive: original 10 tables kept, new columns + `StaffAssignments` +
   `Notifications` tables, seeded areas/categories/demo staff assignment).
   Connection string example in `appsettings.Development.json`:
   ```json
   {
     "ConnectionStrings": {
       "DefaultConnection": "Server=localhost;Database=EComplaintMukhbirDb;Trusted_Connection=True;TrustServerCertificate=True"
     },
     "Admin": { "ApiKey": "choose-a-local-admin-key" }
   }
   ```

### C# backend — Stage 2 endpoints (parity with live API)
Caller identity headers: `X-Clerk-User-Id` (profile) and optional
`X-User-Email` (staff-assignment lookup). Admin endpoints need `X-Admin-Key`.
- `GET /api/categories`
- `POST /api/complaints` — citizen files; precinct is locked to the citizen
  profile area (any area in the body is ignored)
- `GET /api/complaints` (own) · `?queue=mukhbir` · `?queue=officer`
- `GET /api/complaints/{id}`
- `POST /api/complaints/{id}/mukhbir-decision` — `{decision: approve|reject, remarks}`
- `POST /api/complaints/{id}/officer-decision` —
  `{decision: register_fir|reject|schedule_visit, remarks, visitAt, visitInstructions}`
  (FIR number `FIR-<areaId>-<year>-<complaintId>`)
- `GET /api/notifications` · `POST /api/notifications/read`
- `GET|POST /api/admin/staff-assignments`, `DELETE /api/admin/staff-assignments/{id}`
  — higher authority assigns email + role (Mukhbir/PoliceOfficer/Staff) +
  precinct; password/OTP stay with Clerk, nothing secret is stored here.
Statuses match live exactly: `PENDING_MUKHBIR → VERIFIED / REJECTED_BY_MUKHBIR
→ FIR_REGISTERED / REJECTED_BY_OFFICER / VISIT_SCHEDULED`.

### OOP structure (for viva)
- **Inheritance + polymorphism:** abstract `DomainUser` → `ComplainantUser`,
  `MukhbirUser`, `PoliceOfficerUser`, `AdminUser`; each overrides
  `RoleName` and `GetDashboardSections()`.
- **Encapsulation:** `Complaint` status has a private setter and only changes
  through `ApproveByMukhbir`, `RejectByMukhbir`, `RegisterFir`,
  `RejectByOfficer`, `ScheduleVisit`, each guarding its legal starting state.
- **Abstraction:** `IComplaintRepository` / `IComplaintService` interfaces;
  controllers depend on the interface, ADO.NET SQL lives in the repository,
  business rules (precinct lock, area scoping, notifications) in the service.
- **Enums:** `ComplaintStatus` with `ToDbValue()`/`Parse()` mapping to the
  database/live status strings.
- Original Stage 1 code (`Stage1Models.cs`, Areas/Users controllers,
  `DatabaseConnectionFactory`, `schema.sql`) is preserved unchanged; Stage 2
  is additive files (`ComplaintModels.cs`, `ComplaintRepository.cs`,
  `ComplaintService.cs`, complaint/stage-2 controllers, `stage2_migration.sql`).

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

## Local presentation run (clone → localhost:3000)

This is the semester-presentation setup: clone the repo, run the whole
environment locally, and demo the workflow in front of the class.
Clerk (Development instance) works on localhost — password + email OTP
are real, OTP emails really arrive. No deployment needed.

### 1. Clone and install
```bash
git clone https://github.com/zaeemali272/e-complaint-mukhbir-system.git
cd e-complaint-mukhbir-system/frontend
npm install
```

### 2. Environment — `frontend/.env.local`
```bash
cp .env.example .env.local
```
Fill in `.env.local`:
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — Clerk dashboard → API Keys (Development instance)
- `CLERK_SECRET_KEY` — same page, server-only; also required by `/admin`
  to create staff Clerk accounts. Never commit it or share it on screen.
- `DATABASE_URL` — Neon Postgres pooled connection string (free tier), or a
  local Postgres URL. Schema + seeds (6 precincts, categories, dual lab
  staff assignment) are created automatically on first request.
- `NEXT_PUBLIC_ENABLE_DEMO_MODE=false`
- `ADMIN_PASSWORD` — choose a strong password for the `/admin` page
  (no default; unset = admin page locked with setup instructions).
- Leave `NEXT_PUBLIC_API_BASE_URL` unset to use the built-in Next.js API
  routes (the live backend). Set it only for the ASP.NET lab API.

Clerk dashboard settings the flow depends on (already set on the project
app): email sign-up + sign-in, verify at sign-up with **email code**,
**password required at sign-up** (minimum 15 characters), Google enabled.

### 3. Run — one command for everything
From the **repository root**:
```bash
npm run dev:all         # or: bash run-local.sh
```
This starts **both** together with labelled logs (`[frontend]` /
`[backend]`), and **Ctrl+C stops both**:
- Frontend (Next.js): http://localhost:3000 (admin: `/admin`)
- C# backend (ASP.NET Core lab API): http://localhost:5068 (`/health`)

If `dotnet` or SQL Server is missing, the script says so clearly and the
frontend still starts alone — the full demo works via the built-in Next.js
API routes + Neon Postgres. The C# backend additionally needs SQL Server
with `EComplaintMukhbirDb` (`database/schema.sql`) and its connection
string in `backend/EComplaint.Api/appsettings.Development.json`.

Frontend alone also still works:
```bash
cd frontend
npm run dev        # http://localhost:3000
```
First visit shows the homepage; after signing up/in once, later visits open
the login page first. The site is also an installable PWA.

### 4. Presentation demo script
1. **Citizen sign-up** — `/sign-up`: email + password (15+ characters),
   then the OTP code sent to that email. Onboarding: name, CNIC, phone,
   and precinct (chosen once; complaints always file in that precinct —
   it cannot be changed on the complaint form or via the API).
2. **File complaint** — dashboard → My Complaints → Register a Complaint
   (category, title, description, location, date/time). Status:
   `PENDING_MUKHBIR`.
3. **Admin assigns staff** — open `/admin`, enter `ADMIN_PASSWORD`,
   assign a Mukhbir (email, password 15+, name, precinct) and a Police
   Officer (plus badge number + rank). This creates their Clerk accounts
   and role/precinct assignments; there is no staff sign-up. The
   assignments list shows everyone; Deactivate removes queue access.
   (Shortcut for demo: the seeded dual lab account
   `zaeemali272@gmail.com` already holds both roles for all areas.)
4. **Mukhbir verifies** — sign out, sign in as the Mukhbir (assigned
   password, then email OTP). Only their precinct queue is visible.
   Approve with remarks → `VERIFIED`.
5. **Officer registers FIR** — sign in as the Police Officer (password +
   OTP), open the verified complaint, register FIR (number
   `FIR-<areaId>-<year>-<id>`) and/or schedule the station visit.
6. **Citizen tracks** — sign back in as the citizen: FIR number, status
   timeline, remarks, visit schedule, and notifications are visible.

Every sign-in asks password first, then a fresh email OTP, every browser
session; the email is remembered and prefilled. Wrong/short/breached
passwords and wrong OTP codes show visible errors (mistake demo).

## Deploying to Vercel (live, free)
The live deployment runs entirely free: Next.js on Vercel, Clerk password + email-OTP
authentication for everyone, and Neon Postgres. Schema + seeds (areas,
crime categories, staff email assignments) are created idempotently on
first request (`frontend/src/lib/db.ts`).
The ASP.NET Core + SQL Server implementation in `backend/` + `database/`
remains the lab version and can still be used locally by setting
`NEXT_PUBLIC_API_BASE_URL`.

### Stage 2 — Online FIR flow
- **Citizens** sign up with an email OTP code + password (Clerk; password
  sign-in enabled in the Clerk dashboard), then log in with password + email OTP
  (Clerk session reverification) each browser session — email is remembered/prefilled, and a session from a
  previous browser session is signed out and asked to log in again. Public
  sign-up is citizens only; onboarding always creates a Complainant profile.
- **Mukhbir / Police Officer** access is assigned by the higher authority
  from the **`/admin` page** (protected by `ADMIN_PASSWORD`) — there is
  **no staff sign-up**. The authority assigns email, password, role and
  precinct there; it creates the Clerk account and the `staff_assignments`
  row; the employee signs in with that email + password, then email OTP (or Google + OTP), and staff
  access is applied automatically, layered on their account (a citizen
  profile on the same account keeps working). Lab setup: a **single
  assigned email, `zaeemali272@gmail.com`, holds both Mukhbir and Police
  Officer access for all areas** (role `Staff`), since no official
  government emails are available for this university lab project; its
  dashboard has Mukhbir / Officer / My Complaints tabs. For a real
  deployment the authority would insert one row per employee with their
  official email, single role, and area — area scoping then applies as
  before. `/staff-login` is an explainer page pointing staff to sign-in.
- **Returning visitors:** first visit shows the homepage; after signing
  up/in once, later homepage visits redirect signed-out users to
  `/sign-in` (localStorage + cookie flag).
- **Complaint flow:** citizen registers a complaint for an area
  (`PENDING_MUKHBIR`) → that area's Mukhbir, as witness, approves
  (`VERIFIED`) or rejects (`REJECTED_BY_MUKHBIR`) with remarks → that area's
  Police Officer registers the FIR (`FIR_REGISTERED`, number
  `FIR-<areaId>-<year>-<id>`), rejects (`REJECTED_BY_OFFICER`), and schedules
  the station visit (`VISIT_SCHEDULED`). Citizens track status, remarks, FIR
  number, and visit schedule; in-app notifications fire at each step.
  Area scoping is enforced server-side on every read and action.
- API routes: `GET /api/categories`, `GET|POST /api/complaints`,
  `GET /api/complaints/[id]`,
  `POST /api/complaints/[id]/mukhbir-decision`,
  `POST /api/complaints/[id]/officer-decision`,
  `GET /api/notifications`, `POST /api/notifications/read`.
  (The ASP.NET lab API mirrors these Stage 2 endpoints — see C# backend section above.)

1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Environment variables (see `frontend/.env.example`):
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` — Clerk app keys
     (email verification code / OTP enabled in the Clerk dashboard).
   - `DATABASE_URL` — Neon Postgres connection string.
   - `NEXT_PUBLIC_ENABLE_DEMO_MODE=false` — real mode, no mock fallback.
   - `NEXT_PUBLIC_API_BASE_URL` — leave unset on Vercel (built-in API routes).
   - No staff seed-password env vars are needed anymore
     (`MUKHBIR_SEED_PASSWORD` / `OFFICER_SEED_PASSWORD` can be removed from
     Vercel). Staff assignments live in the `staff_assignments` table.
3. Deploy. Citizens sign in with email + password, then OTP (or Google + OTP); the
   assigned staff email opens the dual Mukhbir / Police Officer dashboard
   automatically.
