import { NextResponse } from "next/server";
import { deleteEntry, listEntries, updateEntry } from "@/lib/store";
import {
  assessmentUpdateSchema,
  entryInputSchema,
  findOverlapConflict,
  statusUpdateSchema,
} from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);

  if (body && typeof body === "object" && "status" in body && !("subject" in body) && !("startTime" in body)) {
    const statusParsed = statusUpdateSchema.safeParse(body);
    if (!statusParsed.success) {
      return NextResponse.json(
        { error: statusParsed.error.issues[0]?.message ?? "Invalid status update" },
        { status: 400 },
      );
    }

    const updated = await updateEntry(id, {
      ...(statusParsed.data.assessmentNotes !== undefined
        ? { assessmentNotes: statusParsed.data.assessmentNotes }
        : {}),
      status: statusParsed.data.status,
      incompleteNotes:
        statusParsed.data.status === "incomplete"
          ? statusParsed.data.incompleteNotes.trim()
          : "",
    });

    if (!updated) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }
    return NextResponse.json({ entry: updated });
  }

  const assessment = assessmentUpdateSchema.safeParse(body);
  if (assessment.success) {
    const entry = await updateEntry(id, assessment.data);
    return entry
      ? NextResponse.json({ entry })
      : NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  if (body && typeof body === "object" && ("assessed" in body || "assessmentNotes" in body) && !("subject" in body)) {
    return NextResponse.json(
      { error: assessment.error.issues[0]?.message ?? "Invalid assessment update" },
      { status: 400 },
    );
  }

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
  const conflict = findOverlapConflict(existing, { ...data, id });
  if (conflict) {
    return NextResponse.json(
      {
        error: `Overlaps with ${conflict.subject.toUpperCase()} ${conflict.startTime}–${conflict.endTime}`,
      },
      { status: 409 },
    );
  }

  const updated = await updateEntry(id, {
    date: data.date,
    subject: data.subject,
    startTime: data.startTime,
    endTime: data.endTime,
    description: data.description,
    status: data.status,
    incompleteNotes:
      data.status === "incomplete" ? data.incompleteNotes.trim() : "",
  });

  if (!updated) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }

  return NextResponse.json({ entry: updated });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const ok = await deleteEntry(id);
  if (!ok) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
