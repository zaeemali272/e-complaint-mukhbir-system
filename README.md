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

## Deploying the Frontend to Vercel (testing)
Vercel hosts the Next.js frontend only — the ASP.NET Core API and SQL Server
cannot run on Vercel and need a separate host (e.g. Azure App Service + Azure SQL,
or any Windows/Linux host with SQL Server) for the full live flow.

1. Import this repository in Vercel and set **Root Directory** to `frontend`.
2. Environment variables (see `frontend/.env.example`):
   - `NEXT_PUBLIC_API_BASE_URL` — deployed backend URL; leave unset for demo mode.
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` — leave unset for demo session.
   - `NEXT_PUBLIC_ENABLE_DEMO_MODE` — `true` (default) keeps mock-data fallback.
3. Deploy. In demo mode the full UI flow (sign-in → onboarding → dashboard) is testable
   with no backend at all.
4. When the backend is hosted, allow the Vercel origin in its CORS config, e.g.
   environment variable `Cors__AllowedOrigins__0=https://<your-app>.vercel.app`,
   and set `NEXT_PUBLIC_API_BASE_URL` on Vercel to the backend URL, then redeploy.
