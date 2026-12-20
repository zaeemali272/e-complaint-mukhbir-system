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
    SELECT category_id, name, description FROM crime_categories
    ORDER BY category_id`;
  return NextResponse.json(
    rows.map((r) => ({
      categoryId: r.category_id,
      name: r.name,
      description: r.description,
    }))
  );
}
