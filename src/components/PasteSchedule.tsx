"use client";

import Link from "next/link";
import { useState } from "react";
import { todayISO } from "@/lib/time";
import { EVENT_CATEGORIES } from "@/lib/daily-events";
import { parseSchedule, type ScheduleRow } from "@/lib/parse-schedule";
import { SUBJECTS, SUBJECT_LABELS } from "@/lib/types";

export function PasteSchedule() {
  const [date, setDate] = useState(todayISO);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [unresolved, setUnresolved] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function preview() {
    const result = parseSchedule(text);
    setRows(result.rows);
    setUnresolved(result.unresolved);
    setMessage("");
    setError(result.rows.length ? "" : "No schedule rows found. Paste a Markdown table with Time and Activity columns.");
  }

  async function save() {
    if (!date) {
      setError("Choose the timetable date.");
      return;
    }
    const incomplete = rows.find((row) =>
      !row.startTime || (!row.endTime && (row.kind === "Sleep" || SUBJECTS.some((subject) => subject === row.kind))),
    );
    if (incomplete) {
      setError("Enter the missing time for " + incomplete.activity + ", or remove that row.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/schedule-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, rows }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage(`Imported ${result.studies} study slots and ${result.events} daily events.`);
      setRows([]);
      setText("");
      setUnresolved([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import schedule");
    } finally {
      setSaving(false);
    }
  }

  function updateRow(index: number, patch: Partial<ScheduleRow>) {
    setRows((current) => current.map((row, position) => position === index ? { ...row, ...patch } : row));
  }

  return (
    <div className="space-y-4">
      <label className="block max-w-56 space-y-1 text-sm">
        <span>Timetable date</span>
        <input
          className="field"
          type="date"
          value={date}
          disabled={saving}
          onChange={(event) => {
            setDate(event.target.value);
            setMessage("");
            setError("");
          }}
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Paste a Markdown schedule</span>
        <textarea className="field resize-y" rows={5} maxLength={30000} disabled={saving} value={text} onChange={(event) => {
          setText(event.target.value);
          setRows([]);
          setUnresolved([]);
          setError("");
          setMessage("");
        }} />
      </label>
      <button className="btn btn-ghost" type="button" disabled={saving || !text.trim()} onClick={preview}>Preview schedule</button>
      {unresolved.length > 0 && (
        <div className="text-sm text-[var(--warn)]">
          <p>Rows with unreadable times were omitted. Correct the pasted times to include them.</p>
          <ul className="list-disc pl-5">{unresolved.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </div>
      )}
      {rows.length > 0 && (
        <>
          <p className="text-sm text-[var(--muted)]">Check the times and categories before importing. Study without a named subject is listed under Other. You can choose a subject or remove any row.</p>
          <div className="overflow-x-auto" role="region" tabIndex={0} aria-label="Schedule import preview">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead><tr>{["Start", "End", "Activity", "Category", "Actions"].map((heading) => <th key={heading} scope="col" className="p-2">{heading}</th>)}</tr></thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index} className="border-t border-[var(--line)]">
                    <td className="p-2"><input className="field" type="time" aria-label={`Start time for ${row.activity}`} disabled={saving} value={row.startTime} onChange={(event) => updateRow(index, { startTime: event.target.value })} /></td>
                    <td className="p-2"><input className="field" type="time" aria-label={`End time for ${row.activity}`} disabled={saving || row.kind === "Wake-up"} value={row.endTime} onChange={(event) => updateRow(index, { endTime: event.target.value })} /></td>
                    <th scope="row" className="p-2 font-medium">{row.activity}</th>
                    <td className="p-2">
                      <select className="field" aria-label={`Category for ${row.activity}`} disabled={saving} value={row.kind} onChange={(event) => {
                        const kind = event.target.value as ScheduleRow["kind"];
                        updateRow(index, kind === "Wake-up" ? { kind, endTime: "" } : { kind });
                      }}>
                        <optgroup label="Study">{SUBJECTS.map((subject) => <option key={subject} value={subject}>{SUBJECT_LABELS[subject]}</option>)}</optgroup>
                        <optgroup label="Daily events">{EVENT_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</optgroup>
                      </select>
                    </td>
                    <td className="p-2"><button className="btn btn-ghost !px-2 !py-1" type="button" disabled={saving} onClick={() => setRows((current) => current.filter((_, position) => index !== position))}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn btn-primary" type="button" disabled={saving} onClick={() => void save()}>
            {saving ? "Importing…" : "Import schedule"}
          </button>
        </>
      )}
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      {message && (
        <p role="status" className="text-sm">
          {message}{" "}
          <Link className="font-semibold underline" href={"/?date=" + encodeURIComponent(date)}>
            View imported day
          </Link>
        </p>
      )}
    </div>
  );
}
