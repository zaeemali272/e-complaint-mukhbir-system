#!/usr/bin/env bash
# One-command local run for presentation:
#   ./run-local.sh        (or: npm run dev:all)
# Starts BOTH the Next.js frontend (http://localhost:3000) and the C#
# ASP.NET Core lab backend (http://localhost:5068) together.
# Ctrl+C stops both. If dotnet/SQL Server is missing, the frontend still
# starts alone (it uses its built-in API routes + Neon Postgres) and a
# clear message explains what was skipped.
set -u
cd "$(dirname "$0")"

FRONTEND_PID=""
BACKEND_PID=""

cleanup() {
  echo ""
  echo "[run-local] Stopping…"
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null
  [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null
  wait 2>/dev/null
  echo "[run-local] Both stopped."
  exit 0
}
trap cleanup INT TERM

# --- Frontend dependencies ---------------------------------------------
if [ ! -d frontend/node_modules ]; then
  echo "[run-local] Installing frontend dependencies (first run)…"
  (cd frontend && npm install) || {
    echo "[run-local] ERROR: npm install failed. Is Node.js installed?"
    exit 1
  }
fi
if [ ! -f frontend/.env.local ]; then
  echo "[run-local] WARNING: frontend/.env.local not found."
  echo "[run-local] Copy frontend/.env.example to frontend/.env.local and fill"
  echo "[run-local] Clerk keys, DATABASE_URL and ADMIN_PASSWORD (see README)."
  echo "[run-local] Continuing anyway — app may run in demo/limited mode."
fi

# --- C# backend (optional, graceful) ------------------------------------
if command -v dotnet >/dev/null 2>&1; then
  echo "[run-local] Starting C# backend  -> http://localhost:5068  (health: /health)"
  echo "[run-local] Note: backend needs SQL Server + EComplaintMukhbirDb"
  echo "[run-local] (database/schema.sql) and its connection string in"
  echo "[run-local] backend/EComplaint.Api/appsettings.Development.json."
  dotnet run --project backend/EComplaint.Api/EComplaint.Api.csproj \
    --launch-profile http 2>&1 | stdbuf -oL sed 's/^/[backend]  /' &
  BACKEND_PID=$!
else
  echo "[run-local] dotnet not found — skipping C# backend."
  echo "[run-local] Install .NET SDK + SQL Server to run it, or just use the"
  echo "[run-local] frontend alone: it works fully via built-in API routes."
fi

# --- Frontend ------------------------------------------------------------
echo "[run-local] Starting frontend    -> http://localhost:3000"
echo "[run-local] Admin page           -> http://localhost:3000/admin"
echo "[run-local] Press Ctrl+C to stop everything."
(cd frontend && npm run dev) 2>&1 | stdbuf -oL sed 's/^/[frontend] /' &
FRONTEND_PID=$!

# If either process dies, report it; keep the other running until Ctrl+C.
while true; do
  if [ -n "$BACKEND_PID" ] && ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "[run-local] C# backend stopped (missing SQL Server/connection string?)."
    echo "[run-local] Frontend keeps running — full demo still works on :3000."
    BACKEND_PID=""
  fi
  if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
    echo "[run-local] Frontend stopped."
    cleanup
  fi
  sleep 2
done
