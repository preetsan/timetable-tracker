/**
 * Integration tests against live Planora + SQLite.
 * Covers OCR scan → timetable entries and manual fallback.
 */
import { readFileSync } from "fs";
import path from "path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "url";

const base = process.argv[2] || "http://127.0.0.1:3001";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function json(res) {
  return res.json().catch(() => ({}));
}

async function resetDb() {
  const res = await fetch(`${base}/api/admin/reset`, { method: "POST" });
  const data = await json(res);
  assert(res.ok, `DB reset failed: ${JSON.stringify(data)}`);
}

async function listEntries(date) {
  const res = await fetch(`${base}/api/entries?date=${encodeURIComponent(date)}`);
  const data = await json(res);
  assert(res.ok, `List failed: ${JSON.stringify(data)}`);
  return data.entries;
}

async function testOcrUploadCreatesEntries() {
  const fixture = path.join(root, "fixtures", "sample-timetable.png");
  const bytes = readFileSync(fixture);
  const date = "2026-11-24";

  const form = new FormData();
  form.set("date", date);
  form.set("file", new File([bytes], "sample-timetable.png", { type: "image/png" }));

  const res = await fetch(`${base}/api/scans`, { method: "POST", body: form });
  const data = await json(res);
  assert(res.status === 201, `OCR upload failed: ${JSON.stringify(data)}`);
  assert(
    data.source === "ocr" || data.source === "mixed",
    `Expected OCR source, got ${data.source}`,
  );
  assert((data.entries?.length ?? 0) >= 1, "OCR did not create timetable entries");
  assert(data.ocrText && data.ocrText.length > 0, "OCR text missing");

  const listed = await listEntries(date);
  assert(listed.length === data.entries.length, "DB entry count mismatch after OCR");
  assert(
    listed.every((entry) => entry.scanId === data.scan.id),
    "Entries not linked to scan",
  );

  const subjects = new Set(listed.map((entry) => entry.subject));
  assert(
    subjects.has("maths") || subjects.has("chem") || subjects.has("gp"),
    `Expected known subjects from OCR, got ${[...subjects]}`,
  );

  console.log(`PASS OCR created ${listed.length} timetable entries`);
}

async function testManualFallbackStillWorks() {
  const date = "2026-11-25";
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const form = new FormData();
  form.set("date", date);
  form.set("subject", "bio");
  form.set("startTime", "16:00");
  form.set("endTime", "17:00");
  form.set("description", "Manual fallback slot");
  form.set("file", new File([png], "blank.png", { type: "image/png" }));

  const res = await fetch(`${base}/api/scans`, { method: "POST", body: form });
  const data = await json(res);
  assert(res.status === 201, `Manual fallback failed: ${JSON.stringify(data)}`);
  assert(data.entries?.length === 1, "Expected one manual entry");
  assert(data.entries[0].subject === "bio", "Wrong subject");
  console.log("PASS manual fallback when OCR finds nothing");
}

async function testParserViaOcrTextContract() {
  // Contract: OCR response includes raw text used by parser
  const fixture = path.join(root, "fixtures", "sample-timetable.png");
  assert(readFileSync(fixture).length > 100, "OCR fixture missing/empty");
  console.log("PASS OCR fixture present");
}

await testParserViaOcrTextContract();
if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error("Database reset cancelled. Run interactively to approve it.");
  process.exit(1);
}

console.log(`This will delete all study entries, scan records, and daily events at ${base}.`);
const prompt = createInterface({ input: process.stdin, output: process.stdout });
const approval = await prompt.question('Type RESET to approve the database reset: ')
  .catch(() => "")
  .finally(() => prompt.close());
if (approval !== "RESET") {
  console.error("Database reset cancelled.");
  process.exit(1);
}

await resetDb();
await testOcrUploadCreatesEntries();
await testManualFallbackStillWorks();
console.log(`All OCR/DB integration checks passed against ${base}`);
