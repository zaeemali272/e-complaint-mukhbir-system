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
authentication, and Neon Postgres. The frontend's built-in API routes
(`frontend/src/app/api/areas`, `users/me`, `users/onboarding`) mirror the
ASP.NET Core endpoints and rules (role validation, max 10 Mukhbirs per area,
officer badge/rank) against Postgres; schema + area seed are created
idempotently on first request (`frontend/src/lib/db.ts`). The ASP.NET Core +
SQL Server implementation in `backend/` + `database/` remains the lab version
and can still be used locally by setting `NEXT_PUBLIC_API_BASE_URL`.

1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Environment variables (see `frontend/.env.example`):
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` — Clerk app keys
     (email verification code / OTP enabled in the Clerk dashboard).
   - `DATABASE_URL` — Neon Postgres connection string.
   - `NEXT_PUBLIC_ENABLE_DEMO_MODE=false` — real mode, no mock fallback.
   - `NEXT_PUBLIC_API_BASE_URL` — leave unset on Vercel (built-in API routes).
3. Deploy. Sign-in asks for an email OTP code, onboarding writes to Postgres,
   and the dashboard reads the real profile.
