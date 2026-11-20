"use client";

import { Fragment, useState } from "react";
import {
  SUBJECT_LABELS,
  type Subject,
  type TimetableEntry,
} from "@/lib/types";
import { EntryForm } from "./EntryForm";
import { RowActionIcon } from "./RowActionIcon";

const SHORT_SUBJECT: Record<Subject, string> = {
  chem: "Chem",
  bio: "Bio",
  gp: "GP",
  maths: "Maths",
  econ: "Econ",
};

function displayWork(entry: TimetableEntry): string {
  const { description, subject } = entry;
  const names = [SUBJECT_LABELS[subject], SHORT_SUBJECT[subject]];
  if (subject === "maths") names.push("Math");
  const prefix = new RegExp(`^(?:${names.join("|")})\\s*(?:[:–—-]\\s*|$)`, "i");
  return description.trim().replace(prefix, "").trim() || "—";
}

type EntryListProps = {
  entries: TimetableEntry[];
  onChanged: () => Promise<void> | void;
  onUpdated: (entry: TimetableEntry) => void;
};

export function EntryList({ entries, onChanged, onUpdated }: EntryListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function saveEntryChange(
    entry: TimetableEntry,
    change: { status: "complete" | "pending" } | { assessed: boolean } | { assessmentNotes: string },
  ) {
    setError("");
    setBusyId(entry.id);
    try {
      const res = await fetch(`/api/entries/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      onUpdated(data.entry);
      if (!("assessmentNotes" in change)) return;
      setNoteDrafts((current) => {
        const next = { ...current };
        delete next[entry.id];
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function removeEntry(id: string) {
    if (!window.confirm("Delete this timetable slot?")) return;
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`/api/entries/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  if (entries.length === 0) {
    return (
      <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
        No slots yet for this day. Add your first study block above.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p className="rounded-xl border border-[var(--danger)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
          {error}
        </p>
      ) : null}

      <div className="panel overflow-x-auto rounded-3xl" role="region" aria-label="Day timetable" tabIndex={0}>
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="bg-white/75 text-[var(--muted)]">
            <tr>
              {["Time", "Subject", "Work", "Complete", "Assessed", "Notes", "Actions"].map((heading) => (
                <th key={heading} scope="col" className="px-2 py-2 font-semibold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const label = `${SUBJECT_LABELS[entry.subject]} at ${entry.startTime}`;
              const note = noteDrafts[entry.id] ?? entry.assessmentNotes;
              const disabled = busyId !== null || editingId === entry.id;

              return (
                <Fragment key={entry.id}>
                  <tr className="border-t border-[var(--line)] align-top">
                    <td className="whitespace-nowrap px-2 py-2">{entry.startTime} – {entry.endTime}</td>
                    <th scope="row" className="px-2 py-2 font-semibold"><abbr title={SUBJECT_LABELS[entry.subject]} className="no-underline">{SHORT_SUBJECT[entry.subject]}</abbr></th>
                    <td className="min-w-32 px-2 py-2 [overflow-wrap:anywhere]">
                      {displayWork(entry)}
                      {entry.scanStoredName && (
                        <a
                          className="mt-1 block font-semibold text-[var(--accent)] underline"
                          href={`/uploads/${entry.scanStoredName}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View scan
                        </a>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          className="size-5 accent-[var(--accent)]"
                          aria-label={`Complete ${label}`}
                          checked={entry.status === "complete"}
                          disabled={disabled}
                          onChange={(event) =>
                            void saveEntryChange(entry, { status: event.target.checked ? "complete" : "pending" })
                          }
                        />
                      </label>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="checkbox"
                        className="size-5 accent-[var(--accent)]"
                        aria-label={`Assessed ${label}`}
                        checked={entry.assessed}
                        disabled={disabled}
                        onChange={(event) => void saveEntryChange(entry, { assessed: event.target.checked })}
                      />
                    </td>
                    <td className="min-w-40 px-2 py-2">
                      <textarea
                        className="field resize-y"
                        aria-label={`Assessment notes for ${label}`}
                        placeholder="Add assessment notes"
                        rows={2}
                        maxLength={500}
                        value={note}
                        disabled={disabled}
                        onChange={(event) => {
                          const value = event.target.value;
                          setNoteDrafts((current) => ({ ...current, [entry.id]: value }));
                        }}
                      />
                      {entry.status === "incomplete" && entry.incompleteNotes !== entry.assessmentNotes && (
                        <p className="mt-1 text-[var(--warn)]">Incomplete reason: {entry.incompleteNotes}</p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="btn btn-primary !px-2 !py-1 text-xs"
                          disabled={disabled || note.trim() === entry.assessmentNotes}
                          onClick={() => void saveEntryChange(entry, { assessmentNotes: note.trim() })}
                        >
                          Save
                        </button>
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="btn btn-ghost !px-2 !py-1"
                          type="button"
                          disabled={disabled}
                          aria-label={`Edit ${label}`}
                          title="Edit slot"
                          onClick={() => setEditingId(entry.id)}
                        >
                          <RowActionIcon action="edit" />
                        </button>
                        <button
                          className="btn btn-ghost !px-2 !py-1"
                          type="button"
                          disabled={disabled}
                          aria-label={`Delete ${label}`}
                          title="Delete slot"
                          onClick={() => void removeEntry(entry.id)}
                        >
                          <RowActionIcon action="delete" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  {editingId === entry.id && (
                    <tr className="border-t border-[var(--line)]">
                      <td colSpan={7} className="p-4">
                        <EntryForm
                          initial={entry}
                          submitLabel="Save changes"
                          onCancel={() => setEditingId(null)}
                          onSubmit={async (payload) => {
                            const res = await fetch(`/api/entries/${entry.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                ...payload,
                                status: entry.status,
                                incompleteNotes: entry.incompleteNotes,
                              }),
                            });
                            const data = await res.json();
                            if (!res.ok) throw new Error(data.error || "Update failed");
                            setEditingId(null);
                            await onChanged();
                          }}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
