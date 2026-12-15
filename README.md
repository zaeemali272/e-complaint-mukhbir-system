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
   dotnet run --project backend\EComplaint.Api\EComplaint.Api.csproj