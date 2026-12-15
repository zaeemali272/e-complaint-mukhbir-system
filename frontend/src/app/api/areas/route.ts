import { NextResponse, connection } from "next/server";
import { ensureSchema, getSql, isDatabaseConfigured } from "@/lib/db";

export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { message: "Database is not configured." },
      { status: 503 }
    );
  }
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT area_id, area_name, station_name, station_address
    FROM areas ORDER BY area_id`;
  return NextResponse.json(
    rows.map((r) => ({
      areaId: r.area_id,
      areaName: r.area_name,
      stationName: r.station_name,
      stationAddress: r.station_address,
    }))
  );
}
