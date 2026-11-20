"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { TimetableEntry } from "@/lib/types";
import { formatDisplayDate, formatMinutes, minutesBetween, todayISO } from "@/lib/time";
import { DailyEvents } from "./DailyEvents";
import { CollapsiblePanel } from "./CollapsiblePanel";
import { ClientOnly } from "./ClientOnly";
import { EntryForm } from "./EntryForm";
import { EntryList } from "./EntryList";

const formFallback = (
  <div className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-sm text-[var(--muted)]">
    Loading form…
  </div>
);

export function DayPlanner() {
  const searchParams = useSearchParams();
  const [date, setDate] = useState("");
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (targetDate: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/entries?date=${encodeURIComponent(targetDate)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load timetable");
      setEntries(data.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load timetable");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const fromQuery = searchParams.get("date");
    const initial =
      fromQuery && /^\d{4}-\d{2}-\d{2}$/.test(fromQuery) ? fromQuery : todayISO();
    setDate(initial);
    void load(initial);
  }, [load, searchParams]);

  const planned = entries.reduce(
    (sum, entry) => sum + Math.max(0, minutesBetween(entry.startTime, entry.endTime)),
    0,
  );
  const done = entries
    .filter((entry) => entry.status === "complete")
    .reduce(
      (sum, entry) => sum + Math.max(0, minutesBetween(entry.startTime, entry.endTime)),
      0,
    );

  return (
    <div className="space-y-6">
      <CollapsiblePanel title="Daily plan">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight sm:text-5xl">
              Student Time Table
            </h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--muted)]">
              Block your subjects, track what you actually finished, and keep notes when
              a slot slips.
            </p>
          </div>
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-[var(--muted)]">Viewing</span>
            <input
              className="field min-w-48"
              type="date"
              value={date}
              onChange={(e) => {
                const next = e.target.value;
                setDate(next);
                if (next) void load(next);
              }}
            />
          </label>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/70 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Date
            </p>
            <p className="mt-1 text-lg font-semibold">
              {date ? formatDisplayDate(date) : "…"}
            </p>
          </div>
          <div className="rounded-2xl bg-white/70 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Planned
            </p>
            <p className="mt-1 text-lg font-semibold">{formatMinutes(planned)}</p>
          </div>
          <div className="rounded-2xl bg-white/70 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Completed
            </p>
            <p className="mt-1 text-lg font-semibold">
              {formatMinutes(done)}
              <span className="ml-2 text-sm font-medium text-[var(--muted)]">
                ({planned === 0 ? 0 : Math.round((done / planned) * 100)}%)
              </span>
            </p>
          </div>
        </div>
      </CollapsiblePanel>

      <CollapsiblePanel title="Add a study slot">
        <p className="mt-1 text-sm text-[var(--muted)]">
          Subject, start/end time, and a short description of the work.
        </p>
        <div className="mt-5">
          <ClientOnly fallback={formFallback}>
            <EntryForm
              key={date}
              initial={{ date }}
              onSubmit={async (payload) => {
                const res = await fetch("/api/entries", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(payload),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || "Could not add entry");
                if (payload.date !== date) setDate(payload.date);
                await load(payload.date);
              }}
            />
          </ClientOnly>
        </div>
      </CollapsiblePanel>

      <CollapsiblePanel title="Day timetable">
        <div className="mb-3 flex justify-end">
          <button
            className="btn btn-ghost !py-1.5 text-sm"
            type="button"
            onClick={() => {
              if (date) void load(date);
            }}
          >
            Refresh
          </button>
        </div>
        {error ? (
          <p className="rounded-xl border border-[var(--danger)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        {loading || !date ? (
          <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
            Loading timetable…
          </div>
        ) : (
          <ClientOnly fallback={formFallback}>
            <EntryList
              key={date}
              entries={entries}
              onChanged={() => load(date)}
              onUpdated={(updated) =>
                setEntries((current) =>
                  current.map((entry) => (entry.id === updated.id ? updated : entry)),
                )
              }
            />
          </ClientOnly>
        )}
      </CollapsiblePanel>
      <CollapsiblePanel title="Daily events">
        {date && (
          <ClientOnly fallback={formFallback}>
            <DailyEvents key={date} date={date} />
          </ClientOnly>
        )}
      </CollapsiblePanel>
    </div>
  );
}
