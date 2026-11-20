import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { DailyEvent } from "@/lib/daily-events";
import { getDb } from "@/lib/db";
import { eventInput } from "@/lib/validation";

const dateField = z.iso.date();
function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const date = dateField.safeParse(new URL(request.url).searchParams.get("date"));
  if (!date.success) return error("Choose a valid date", 400);

  const events = getDb().prepare(
    `SELECT id, date, category, start_time AS startTime, end_time AS endTime, notes
     FROM daily_events WHERE date = ? ORDER BY start_time, id`,
  ).all(date.data);
  return NextResponse.json({ events });
}

export async function POST(request: Request) {
  const input = eventInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return error(input.error.issues[0].message, 400);

  const event: DailyEvent = { id: randomUUID(), ...input.data };
  getDb().prepare(
    "INSERT INTO daily_events (id, date, category, start_time, end_time, notes) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(event.id, event.date, event.category, event.startTime, event.endTime, event.notes);
  return NextResponse.json({ event }, { status: 201 });
}

export async function PATCH(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return error("Event ID is required", 400);

  const input = eventInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return error(input.error.issues[0].message, 400);

  const event = { id, ...input.data };
  const result = getDb().prepare(
    "UPDATE daily_events SET category = ?, start_time = ?, end_time = ?, notes = ? WHERE id = ? AND date = ?",
  ).run(event.category, event.startTime, event.endTime, event.notes, event.id, event.date);
  if (!result.changes) return error("Event not found", 404);
  return NextResponse.json({ event });
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return error("Event ID is required", 400);

  const result = getDb().prepare("DELETE FROM daily_events WHERE id = ?").run(id);
  if (!result.changes) return error("Event not found", 404);
  return NextResponse.json({ ok: true });
}
