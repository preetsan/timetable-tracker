import { NextResponse } from "next/server";
import {
  createEntry,
  getEntriesForDate,
  listEntries,
} from "@/lib/store";
import {
  entryInputSchema,
  findOverlapConflict,
  searchSchema,
} from "@/lib/validation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = searchSchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    date: searchParams.get("date") ?? undefined,
    subject: searchParams.get("subject") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid search" },
      { status: 400 },
    );
  }

  const { q, date, subject, status, from, to } = parsed.data;
  let entries = date ? await getEntriesForDate(date) : await listEntries();

  if (subject) entries = entries.filter((e) => e.subject === subject);
  if (status) entries = entries.filter((e) => e.status === status);
  if (from) entries = entries.filter((e) => e.date >= from);
  if (to) entries = entries.filter((e) => e.date <= to);
  if (q?.trim()) {
    const needle = q.trim().toLowerCase();
    entries = entries.filter(
      (e) =>
        e.description.toLowerCase().includes(needle) ||
        e.incompleteNotes.toLowerCase().includes(needle) ||
        e.subject.includes(needle),
    );
  }

  return NextResponse.json({ entries });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = entryInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid entry",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const existing = await listEntries();
  const conflict = findOverlapConflict(existing, data);
  if (conflict) {
    return NextResponse.json(
      {
        error: `Overlaps with ${conflict.subject.toUpperCase()} ${conflict.startTime}–${conflict.endTime}`,
      },
      { status: 409 },
    );
  }

  const entry = await createEntry({
    date: data.date,
    subject: data.subject,
    startTime: data.startTime,
    endTime: data.endTime,
    description: data.description,
    status: data.status,
    incompleteNotes:
      data.status === "incomplete" ? data.incompleteNotes.trim() : "",
    scanId: null,
  });

  return NextResponse.json({ entry }, { status: 201 });
}
