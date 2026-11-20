import { NextResponse } from "next/server";
import { resetDatabase } from "@/lib/db";

/** Dev/test only: wipe SQLite so integration tests start from an empty DB. */
export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available" }, { status: 403 });
  }

  resetDatabase();
  return NextResponse.json({ ok: true, message: "Database cleared" });
}
