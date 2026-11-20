import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { EVENT_CATEGORIES } from "@/lib/daily-events";
import { getDb } from "@/lib/db";
import { createEntry } from "@/lib/store";
import { SUBJECTS } from "@/lib/types";
import { entryInputSchema, eventInput, findOverlapConflict } from "@/lib/validation";
import type { TimetableEntry } from "@/lib/types";

const importInput = z.object({
  date: z.iso.date(),
  rows: z.array(z.object({
    kind: z.enum([...SUBJECTS, ...EVENT_CATEGORIES]),
    startTime: z.string(),
    endTime: z.string(),
    activity: z.string(),
  })).min(1).max(100),
});

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const parsed = importInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("Choose a valid date and 1 to 100 schedule rows", 400);

  const { date, rows } = parsed.data;
  const studies = [];
  const events = [];
  for (const row of rows) {
    const subject = SUBJECTS.find((value) => value === row.kind);
    if (subject) {
      const slot = entryInputSchema.safeParse({ ...row, date, subject, description: row.activity });
      if (!slot.success) return error(`${row.activity}: ${slot.error.issues[0].message}`, 400);
      studies.push(slot.data);
    } else {
      const event = eventInput.safeParse({ ...row, date, category: row.kind, notes: row.activity, endTime: row.endTime || null });
      if (!event.success) return error(`${row.activity}: ${event.error.issues[0].message}`, 400);
      events.push(event.data);
    }
  }

  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const existing = db.prepare("SELECT id, date, subject, start_time AS startTime, end_time AS endTime FROM entries WHERE date = ?").all(date);
    const scheduled = existing as Pick<TimetableEntry, "id" | "date" | "subject" | "startTime" | "endTime">[];
    for (const study of studies) {
      const conflict = findOverlapConflict(scheduled, study);
      if (conflict) {
        db.exec("ROLLBACK");
        return error(`${study.description} overlaps with a study slot at ${conflict.startTime}–${conflict.endTime}`, 409);
      }
      scheduled.push(createEntry({ ...study, scanId: null }));
    }

    const insert = db.prepare("INSERT INTO daily_events (id, date, category, start_time, end_time, notes) VALUES (?, ?, ?, ?, ?, ?)");
    for (const event of events) {
      const duplicate = db.prepare("SELECT 1 FROM daily_events WHERE date = ? AND category = ? AND start_time = ? AND end_time IS ? AND notes = ?")
        .get(date, event.category, event.startTime, event.endTime, event.notes);
      if (duplicate) {
        db.exec("ROLLBACK");
        return error(`${event.notes} at ${event.startTime} is already in Daily events`, 409);
      }
      insert.run(randomUUID(), date, event.category, event.startTime, event.endTime, event.notes);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return NextResponse.json({ studies: studies.length, events: events.length }, { status: 201 });
}
