import { NextResponse } from "next/server";
import { canOcrMimeType, readScanText } from "@/lib/ocr";
import { parseTimetableText, type ParsedSlot } from "@/lib/parse-timetable";
import {
  createTimetableFromUpload,
  getEntriesForDate,
  listScans,
  saveUploadFile,
} from "@/lib/store";
import { normalizeTime } from "@/lib/time";
import type { Subject } from "@/lib/types";
import { transcribeWithVision } from "@/lib/vision-transcription";
import {
  ALLOWED_SCAN_TYPES,
  MAX_SCAN_BYTES,
  entryInputSchema,
  findOverlapConflict,
  resolveScanMimeType,
} from "@/lib/validation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  let scans = await listScans();
  if (date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Date must be YYYY-MM-DD" }, { status: 400 });
    }
    scans = scans.filter((scan) => scan.date === date);
  }
  return NextResponse.json({ scans });
}

function manualSlotFromForm(form: FormData): ParsedSlot | null {
  const subject = String(form.get("subject") ?? "").trim();
  const startTime = String(form.get("startTime") ?? "").trim();
  const endTime = String(form.get("endTime") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();

  if (!subject && !startTime && !endTime && !description) return null;

  const parsed = entryInputSchema.safeParse({
    date: String(form.get("date") ?? ""),
    subject,
    startTime,
    endTime,
    description,
    status: "pending",
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid manual timetable details");
  }

  return {
    subject: parsed.data.subject,
    startTime: parsed.data.startTime,
    endTime: parsed.data.endTime,
    description: parsed.data.description,
  };
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }

  const date = String(form.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Choose a valid date" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a file to upload" }, { status: 400 });
  }

  const mimeType = resolveScanMimeType(file.name || "scan", file.type || "");
  if (!ALLOWED_SCAN_TYPES.has(mimeType)) {
    return NextResponse.json(
      { error: "Upload a JPG, PNG, WEBP, HEIC, or PDF scan" },
      { status: 400 },
    );
  }

  if (file.size <= 0 || file.size > MAX_SCAN_BYTES) {
    return NextResponse.json(
      { error: "File must be between 1 byte and 5 MB" },
      { status: 400 },
    );
  }

  const preview = form.get("action") === "transcribe";
  const transcription = form.get("transcription");
  if (transcription !== null && typeof transcription !== "string") {
    return NextResponse.json({ error: "Expected timetable text" }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (preview) {
    if (!canOcrMimeType(mimeType)) {
      return NextResponse.json(
        { error: "Scan transcription supports JPG, PNG, and WEBP." },
        { status: 400 },
      );
    }

    try {
      const key = process.env.OPENAI_API_KEY?.trim();
      const text = key
        ? await transcribeWithVision(bytes, mimeType, key)
        : (await readScanText(bytes, mimeType)).text;
      return NextResponse.json({ ocrText: text });
    } catch {
      return NextResponse.json(
        { error: "Could not transcribe the scan. Try again or paste the timetable text." },
        { status: 422 },
      );
    }
  }

  let manualSlot: ParsedSlot | null = null;
  try {
    manualSlot = manualSlotFromForm(form);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid manual details" },
      { status: 400 },
    );
  }

  let ocrText = transcription?.trim() ?? "";
  let ocrConfidence = 0;
  let slots: ParsedSlot[] = [];
  let source: "ocr" | "manual" | "mixed" = "manual";

  if (transcription !== null) {
    slots = parseTimetableText(ocrText);
    if (slots.length > 0) source = manualSlot ? "mixed" : "ocr";
  } else if (canOcrMimeType(mimeType)) {
    try {
      const ocr = await readScanText(bytes, mimeType);
      ocrText = ocr.text;
      ocrConfidence = ocr.confidence;
      slots = parseTimetableText(ocr.text);
      if (slots.length > 0) source = manualSlot ? "mixed" : "ocr";
    } catch (error) {
      if (!manualSlot) {
        return NextResponse.json(
          {
            error:
              error instanceof Error
                ? error.message
                : "Could not read the scanned timetable",
          },
          { status: 422 },
        );
      }
    }
  }

  if (manualSlot) {
    const duplicate = slots.some(
      (slot) =>
        slot.subject === manualSlot!.subject &&
        slot.startTime === manualSlot!.startTime &&
        slot.endTime === manualSlot!.endTime,
    );
    if (!duplicate) slots.push(manualSlot);
    if (source === "ocr") source = "mixed";
  }

  if (slots.length === 0) {
    return NextResponse.json(
      {
        error:
          "No timetable slots found. Enter one slot per line, such as Maths 08:00-09:30 Vectors, or fill the optional slot fields.",
        ocrText,
        ocrConfidence,
      },
      { status: 422 },
    );
  }

  // Normalize + validate overlaps against existing + within batch
  const existing = await getEntriesForDate(date);
  const accepted: ParsedSlot[] = [];

  for (const slot of slots) {
    const normalized = {
      subject: slot.subject as Subject,
      startTime: normalizeTime(slot.startTime),
      endTime: normalizeTime(slot.endTime),
      description: slot.description.trim(),
    };

    if (normalized.endTime <= normalized.startTime) continue;
    if (normalized.description.length < 3) continue;

    const againstExisting = findOverlapConflict(existing, {
      date,
      startTime: normalized.startTime,
      endTime: normalized.endTime,
    });
    const againstBatch = findOverlapConflict(
      accepted.map((item, index) => ({
        id: `batch-${index}`,
        date,
        subject: item.subject,
        startTime: item.startTime,
        endTime: item.endTime,
        description: item.description,
        status: "pending" as const,
        incompleteNotes: "",
        assessmentNotes: "",
        assessed: false,
        scanId: null,
        createdAt: "",
        updatedAt: "",
      })),
      {
        date,
        startTime: normalized.startTime,
        endTime: normalized.endTime,
      },
    );

    if (againstExisting || againstBatch) continue;
    accepted.push(normalized);
  }

  if (accepted.length === 0) {
    return NextResponse.json(
      {
        error:
          "Parsed slots overlap existing timetable entries. Pick another date or edit times.",
        ocrText,
      },
      { status: 409 },
    );
  }

  const storedName = await saveUploadFile(file.name || "scan", bytes);
  const { scan, entries } = await createTimetableFromUpload({
    date,
    slots: accepted,
    originalName: file.name || storedName,
    storedName,
    mimeType,
    size: file.size,
  });

  return NextResponse.json(
    {
      scan,
      entries,
      entry: entries[0],
      source,
      ocrText,
      ocrConfidence,
      createdCount: entries.length,
    },
    { status: 201 },
  );
}
