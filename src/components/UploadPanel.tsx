"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  SUBJECTS,
  SUBJECT_LABELS,
  type DayScan,
  type Subject,
  type TimetableEntry,
} from "@/lib/types";
import { formatDisplayDate, normalizeTime, todayISO } from "@/lib/time";
import {
  ALLOWED_SCAN_TYPES,
  MAX_SCAN_BYTES,
  TRANSCRIBABLE_SCAN_TYPES,
  resolveScanMimeType,
} from "@/lib/validation";

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

async function loadScans(): Promise<DayScan[]> {
  const res = await fetch("/api/scans");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Could not load uploads");
  return data.scans;
}

export function UploadPanel() {
  const [date, setDate] = useState(todayISO);
  const [subject, setSubject] = useState<Subject | "">("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [scans, setScans] = useState<DayScan[]>([]);
  const [createdEntries, setCreatedEntries] = useState<TimetableEntry[]>([]);
  const [transcription, setTranscription] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [createdDate, setCreatedDate] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    void loadScans().then(setScans).catch((err) => {
      setError(err instanceof Error ? err.message : "Could not load uploads");
    });
  }, []);

  const manualFilled = Boolean(subject || startTime || endTime || description.trim());

  async function readScan() {
    if (!file || reading || uploading) return;
    setReading(true);
    setError("");
    try {
      const form = new FormData();
      form.set("action", "transcribe");
      form.set("date", date);
      form.set("file", file);
      const res = await fetch("/api/scans", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not read scan");
      if (!data.ocrText?.trim()) throw new Error("No text found. You can paste or type it below.");
      setTranscription(data.ocrText);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read scan");
    } finally {
      setReading(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (reading || uploading) return;
    setError("");
    setMessage("");
    setCreatedDate("");
    setCreatedEntries([]);

    if (!date) {
      setError("Choose the timetable date");
      return;
    }
    if (!file) {
      setError("Choose a scanned timetable image");
      return;
    }
    if (!transcription.trim() && !manualFilled) {
      setError("Read the scan, paste timetable text, or enter a manual slot before saving.");
      return;
    }

    if (manualFilled) {
      if (!subject) {
        setError("Choose a subject for the manual slot");
        return;
      }
      if (!startTime || !endTime) {
        setError("Start and end times are required for the manual slot");
        return;
      }
      if (normalizeTime(endTime) <= normalizeTime(startTime)) {
        setError("End time must be after start time");
        return;
      }
      if (description.trim().length < 3) {
        setError("Description needs at least 3 characters");
        return;
      }
    }

    const mimeType = resolveScanMimeType(file.name || "scan", file.type || "");
    if (!ALLOWED_SCAN_TYPES.has(mimeType)) {
      setError("Upload a JPG, PNG, WEBP, HEIC, or PDF");
      return;
    }
    if (file.size > MAX_SCAN_BYTES) {
      setError("File must be 5 MB or smaller");
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.set("date", date);
      form.set("file", file);
      form.set("transcription", transcription);
      if (manualFilled) {
        form.set("subject", subject);
        form.set("startTime", normalizeTime(startTime));
        form.set("endTime", normalizeTime(endTime));
        form.set("description", description.trim());
      }

      const res = await fetch("/api/scans", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }

      const count = Number(data.createdCount ?? data.entries?.length ?? 1);
      const via =
        data.source === "ocr"
          ? "from timetable text"
          : data.source === "mixed"
            ? "from the scan plus your manual slot"
            : "from your manual slot";

      setMessage(
        `Created ${count} timetable slot${count === 1 ? "" : "s"} for ${formatDisplayDate(date)} ${via}.`,
      );
      setCreatedDate(date);
      setCreatedEntries(data.entries ?? (data.entry ? [data.entry] : []));
      setTranscription("");
      setSubject("");
      setStartTime("");
      setEndTime("");
      setDescription("");
      setFile(null);
      const input = document.getElementById("scan-file") as HTMLInputElement | null;
      if (input) input.value = "";
      setScans(await loadScans());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel rise rounded-[2rem] p-6 sm:p-8">
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight">
          Upload a scanned timetable
        </h1>
        <p className="mt-2 max-w-2xl text-[var(--muted)]">
          Read a JPG, PNG, or WEBP scan, then review the text before saving. When
          OpenAI is configured, reading a scan sends the image to OpenAI.
        </p>

        <form onSubmit={onSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-[var(--muted)]">Timetable date</span>
            <input
              className="field"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-[var(--muted)]">Scan file</span>
            <input
              id="scan-file"
              className="field"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf"
              disabled={reading || uploading}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setTranscription("");
                setError("");
              }}
            />
          </label>

          {file ? (
            <div className="space-y-3 sm:col-span-2">
              {TRANSCRIBABLE_SCAN_TYPES.has(
                resolveScanMimeType(file.name, file.type),
              ) ? (
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={readScan}
                  disabled={!date || reading || uploading}
                >
                  {reading ? "Reading scan…" : "Read scan to text"}
                </button>
              ) : null}
              <label className="block space-y-1.5 text-sm">
                <span className="font-semibold text-[var(--muted)]">Timetable text</span>
                <textarea
                  className="field"
                  rows={6}
                  value={transcription}
                  onChange={(e) => setTranscription(e.target.value)}
                  disabled={reading || uploading}
                  placeholder="Maths 08:00-09:30 Vectors"
                />
              </label>
              <p className="text-sm text-[var(--muted)]">
                Correct unclear subjects and times before saving. Use one slot per line.
              </p>
            </div>
          ) : null}

          <div className="sm:col-span-2 rounded-2xl border border-dashed border-[var(--line)] bg-white/50 p-4">
            <p className="text-sm font-semibold text-[var(--ink)]">
              Optional manual slot (fallback)
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Add a slot the scan missed or enter a slot manually.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm">
                <span className="font-semibold text-[var(--muted)]">Subject</span>
                <select
                  className="field"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as Subject | "")}
                >
                  <option value="">Select subject</option>
                  {SUBJECTS.map((item) => (
                    <option key={item} value={item}>
                      {SUBJECT_LABELS[item]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm sm:col-span-1">
                <span className="font-semibold text-[var(--muted)]">Work description</span>
                <input
                  className="field"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional"
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-semibold text-[var(--muted)]">Start</span>
                <input
                  className="field"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-semibold text-[var(--muted)]">End</span>
                <input
                  className="field"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </label>
            </div>
          </div>

          <div className="sm:col-span-2">
            <button className="btn btn-primary" type="submit" disabled={reading || uploading}>
              {uploading ? "Saving…" : "Save timetable"}
            </button>
          </div>
        </form>

        {error ? (
          <p className="mt-4 rounded-xl border border-[var(--danger)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        {message ? (
          <div className="mt-4 space-y-2 rounded-xl border border-[var(--ok)]/30 bg-emerald-50 px-3 py-3 text-sm text-[var(--ok)]">
            <p>{message}</p>
            {createdEntries.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-[var(--ink)]">
                {createdEntries.map((entry) => (
                  <li key={entry.id}>
                    {SUBJECT_LABELS[entry.subject]} {entry.startTime}–{entry.endTime}:{" "}
                    {entry.description}
                  </li>
                ))}
              </ul>
            ) : null}
            {createdDate ? (
              <Link className="font-semibold underline" href={`/?date=${createdDate}`}>
                Open that day’s timetable
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="panel rise rounded-[2rem] p-6 sm:p-8" style={{ animationDelay: "80ms" }}>
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
          Uploaded scans
        </h2>
        {scans.length === 0 ? (
          <p className="mt-4 text-[var(--muted)]">No scans uploaded yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {scans.map((scan) => (
              <li
                key={scan.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)]/80 bg-white/70 px-4 py-3"
              >
                <div>
                  <p className="font-semibold">{formatDisplayDate(scan.date)}</p>
                  <p className="text-sm text-[var(--muted)]">
                    {scan.originalName} · {formatBytes(scan.size)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link className="btn btn-ghost !py-2 text-sm" href={`/?date=${scan.date}`}>
                    Timetable
                  </Link>
                  <a
                    className="btn btn-ghost !py-2 text-sm"
                    href={`/uploads/${scan.storedName}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open scan
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
