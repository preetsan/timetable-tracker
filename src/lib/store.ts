import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { getDb } from "./db";
import type {
  CompletionStatus,
  DayScan,
  Subject,
  TimetableEntry,
} from "./types";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

type EntryRow = {
  id: string;
  date: string;
  subject: string;
  start_time: string;
  end_time: string;
  description: string;
  status: string;
  incomplete_notes: string;
  assessment_notes: string;
  assessed: number;
  scan_id: string | null;
  scan_stored_name?: string | null;
  created_at: string;
  updated_at: string;
};

type ScanRow = {
  id: string;
  date: string;
  original_name: string;
  stored_name: string;
  mime_type: string;
  size: number;
  entry_id: string | null;
  uploaded_at: string;
};

function mapEntry(row: EntryRow): TimetableEntry {
  return {
    id: row.id,
    date: row.date,
    subject: row.subject as Subject,
    startTime: row.start_time,
    endTime: row.end_time,
    description: row.description,
    status: row.status as CompletionStatus,
    incompleteNotes: row.incomplete_notes,
    assessmentNotes: row.assessment_notes,
    assessed: row.assessed === 1,
    scanId: row.scan_id,
    scanStoredName: row.scan_stored_name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const ENTRY_SELECT = `
  SELECT e.*, s.stored_name AS scan_stored_name
  FROM entries e
  LEFT JOIN scans s ON s.id = e.scan_id
`;

function mapScan(row: ScanRow): DayScan {
  return {
    id: row.id,
    date: row.date,
    originalName: row.original_name,
    storedName: row.stored_name,
    mimeType: row.mime_type,
    size: row.size,
    entryId: row.entry_id,
    uploadedAt: row.uploaded_at,
  };
}

export async function listEntries(): Promise<TimetableEntry[]> {
  const rows = getDb()
    .prepare(
      `${ENTRY_SELECT}
       ORDER BY e.date DESC, e.start_time ASC`,
    )
    .all() as EntryRow[];
  return rows.map(mapEntry);
}

export async function getEntriesForDate(date: string): Promise<TimetableEntry[]> {
  const rows = getDb()
    .prepare(
      `${ENTRY_SELECT}
       WHERE e.date = ?
       ORDER BY e.start_time ASC`,
    )
    .all(date) as EntryRow[];
  return rows.map(mapEntry);
}

export function createEntry(
  input: Omit<TimetableEntry, "id" | "createdAt" | "updatedAt" | "assessmentNotes" | "assessed">,
): TimetableEntry {
  const now = new Date().toISOString();
  const entry: TimetableEntry = {
    ...input,
    assessmentNotes: "",
    assessed: false,
    scanId: input.scanId ?? null,
    id: randomUUID(),
    createdAt: now,
    updatedAt: now,
  };

  getDb()
    .prepare(
      `INSERT INTO entries (
        id, date, subject, start_time, end_time, description,
        status, incomplete_notes, scan_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      entry.id,
      entry.date,
      entry.subject,
      entry.startTime,
      entry.endTime,
      entry.description,
      entry.status,
      entry.incompleteNotes,
      entry.scanId,
      entry.createdAt,
      entry.updatedAt,
    );

  return entry;
}

export async function updateEntry(
  id: string,
  patch: Partial<Omit<TimetableEntry, "id" | "createdAt">>,
): Promise<TimetableEntry | null> {
  const existing = getDb()
    .prepare(`${ENTRY_SELECT} WHERE e.id = ?`)
    .get(id) as EntryRow | undefined;
  if (!existing) return null;

  const current = mapEntry(existing);
  const updated: TimetableEntry = {
    ...current,
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  };

  getDb()
    .prepare(
      `UPDATE entries SET
        date = ?, subject = ?, start_time = ?, end_time = ?, description = ?,
        status = ?, incomplete_notes = ?, assessment_notes = ?, assessed = ?, scan_id = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      updated.date,
      updated.subject,
      updated.startTime,
      updated.endTime,
      updated.description,
      updated.status,
      updated.incompleteNotes,
      updated.assessmentNotes,
      Number(updated.assessed),
      updated.scanId ?? null,
      updated.updatedAt,
      id,
    );

  return updated;
}

export async function deleteEntry(id: string): Promise<boolean> {
  const result = getDb().prepare(`DELETE FROM entries WHERE id = ?`).run(id);
  return Number(result.changes) > 0;
}

export async function listScans(): Promise<DayScan[]> {
  const rows = getDb()
    .prepare(`SELECT * FROM scans ORDER BY uploaded_at DESC`)
    .all() as ScanRow[];
  return rows.map(mapScan);
}

export async function addScan(
  input: Omit<DayScan, "id" | "uploadedAt">,
): Promise<DayScan> {
  const scan: DayScan = {
    ...input,
    entryId: input.entryId ?? null,
    id: randomUUID(),
    uploadedAt: new Date().toISOString(),
  };

  getDb()
    .prepare(
      `INSERT INTO scans (
        id, date, original_name, stored_name, mime_type, size, entry_id, uploaded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      scan.id,
      scan.date,
      scan.originalName,
      scan.storedName,
      scan.mimeType,
      scan.size,
      scan.entryId,
      scan.uploadedAt,
    );

  return scan;
}

/** Save scan and create one or more timetable entries linked to it. */
export async function createTimetableFromUpload(input: {
  date: string;
  slots: Array<{
    subject: Subject;
    startTime: string;
    endTime: string;
    description: string;
  }>;
  originalName: string;
  storedName: string;
  mimeType: string;
  size: number;
}): Promise<{ scan: DayScan; entries: TimetableEntry[] }> {
  if (input.slots.length === 0) {
    throw new Error("No timetable slots to create");
  }

  const db = getDb();
  const now = new Date().toISOString();
  const scanId = randomUUID();
  const entryIds = input.slots.map(() => randomUUID());

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO scans (
        id, date, original_name, stored_name, mime_type, size, entry_id, uploaded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      scanId,
      input.date,
      input.originalName,
      input.storedName,
      input.mimeType,
      input.size,
      entryIds[0],
      now,
    );

    const insertEntry = db.prepare(
      `INSERT INTO entries (
        id, date, subject, start_time, end_time, description,
        status, incomplete_notes, scan_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', '', ?, ?, ?)`,
    );

    input.slots.forEach((slot, index) => {
      insertEntry.run(
        entryIds[index],
        input.date,
        slot.subject,
        slot.startTime,
        slot.endTime,
        slot.description,
        scanId,
        now,
        now,
      );
    });

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const entries: TimetableEntry[] = input.slots.map((slot, index) => ({
    id: entryIds[index],
    date: input.date,
    subject: slot.subject,
    startTime: slot.startTime,
    endTime: slot.endTime,
    description: slot.description,
    status: "pending",
    incompleteNotes: "",
    assessmentNotes: "",
    assessed: false,
    scanId,
    scanStoredName: input.storedName,
    createdAt: now,
    updatedAt: now,
  }));

  return {
    scan: {
      id: scanId,
      date: input.date,
      originalName: input.originalName,
      storedName: input.storedName,
      mimeType: input.mimeType,
      size: input.size,
      entryId: entryIds[0],
      uploadedAt: now,
    },
    entries,
  };
}

export async function saveUploadFile(
  fileName: string,
  bytes: Buffer,
): Promise<string> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storedName = `${Date.now()}-${randomUUID().slice(0, 8)}-${safe}`;
  await fs.writeFile(path.join(UPLOAD_DIR, storedName), bytes);
  return storedName;
}

export { UPLOAD_DIR };
export { resetDatabase } from "./db";
