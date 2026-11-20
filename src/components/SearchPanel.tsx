"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  SUBJECTS,
  SUBJECT_LABELS,
  STATUSES,
  type TimetableEntry,
} from "@/lib/types";
import { formatDisplayDate, formatMinutes, minutesBetween } from "@/lib/time";

export function SearchPanel() {
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function runSearch(params?: {
    q?: string;
    subject?: string;
    status?: string;
    from?: string;
    to?: string;
  }) {
    setLoading(true);
    setError("");
    const query = new URLSearchParams();
    const next = {
      q: params?.q ?? q,
      subject: params?.subject ?? subject,
      status: params?.status ?? status,
      from: params?.from ?? from,
      to: params?.to ?? to,
    };
    Object.entries(next).forEach(([key, value]) => {
      if (value) query.set(key, value);
    });

    try {
      const res = await fetch(`/api/entries?${query.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search failed");
      setEntries(data.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSearch();
    // initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (from && to && to < from) {
      setError("End date must be on or after start date");
      return;
    }
    void runSearch();
  }

  const grouped = entries.reduce<Record<string, TimetableEntry[]>>((acc, entry) => {
    (acc[entry.date] ??= []).push(entry);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <section className="panel rise rounded-[2rem] p-6 sm:p-8">
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight">
          Search past timetables
        </h1>
        <p className="mt-2 max-w-2xl text-[var(--muted)]">
          Filter by keyword, subject, completion status, or date range.
        </p>

        <form onSubmit={onSubmit} className="mt-6 grid gap-4 lg:grid-cols-6">
          <label className="space-y-1.5 text-sm lg:col-span-2">
            <span className="font-semibold text-[var(--muted)]">Keyword</span>
            <input
              className="field"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="description or incomplete note"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-[var(--muted)]">Subject</span>
            <select className="field" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">Any</option>
              {SUBJECTS.map((item) => (
                <option key={item} value={item}>
                  {SUBJECT_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-[var(--muted)]">Status</span>
            <select className="field" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-[var(--muted)]">From</span>
            <input className="field" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-[var(--muted)]">To</span>
            <input className="field" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <div className="flex items-end lg:col-span-6">
            <button className="btn btn-primary" type="submit">
              Search
            </button>
          </div>
        </form>
      </section>

      {error ? (
        <p className="rounded-xl border border-[var(--danger)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
          Searching…
        </div>
      ) : entries.length === 0 ? (
        <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
          No matching timetable entries.
        </div>
      ) : (
        Object.entries(grouped).map(([date, dayEntries]) => (
          <section key={date} className="panel rise rounded-[1.75rem] p-5 sm:p-6">
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
              {formatDisplayDate(date)}
            </h2>
            <ul className="mt-4 space-y-3">
              {dayEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-2xl border border-[var(--line)]/80 bg-white/70 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <strong>{SUBJECT_LABELS[entry.subject]}</strong>
                    <span className={`badge badge-${entry.status}`}>{entry.status}</span>
                    <span className="text-sm text-[var(--muted)]">
                      {entry.startTime}–{entry.endTime} ·{" "}
                      {formatMinutes(minutesBetween(entry.startTime, entry.endTime))}
                    </span>
                  </div>
                  <p className="mt-1 text-sm">{entry.description}</p>
                  {entry.incompleteNotes ? (
                    <p className="mt-1 text-sm text-[var(--warn)]">Note: {entry.incompleteNotes}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
