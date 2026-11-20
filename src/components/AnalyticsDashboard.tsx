"use client";

import { useEffect, useState } from "react";
import type { AnalyticsSummary } from "@/lib/types";
import { SUBJECT_LABELS } from "@/lib/types";
import { formatMinutes } from "@/lib/time";

export function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/analytics");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load analytics");
        setAnalytics(data.analytics);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load analytics");
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  if (loading) {
    return (
      <div className="panel rounded-[2rem] px-5 py-12 text-center text-[var(--muted)]">
        Building analytics…
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="rounded-xl border border-[var(--danger)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
        {error || "No analytics available"}
      </div>
    );
  }

  const ratioPct = Math.round(analytics.sayDoRatio * 100);
  const maxDay = Math.max(...analytics.byDay.map((d) => d.plannedMinutes), 1);
  const maxReason = Math.max(...analytics.topIncompleteReasons.map((r) => r.count), 1);

  return (
    <div className="space-y-6">
      <section className="panel rise rounded-[2rem] p-6 sm:p-8">
        <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight">
          Say vs do
        </h1>
        <p className="mt-2 max-w-2xl text-[var(--muted)]">
          Compare planned study minutes with what you actually completed, and spot the
          reasons incomplete slots keep repeating.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Say / do ratio" value={`${ratioPct}%`} />
          <Stat label="Planned" value={formatMinutes(analytics.plannedMinutes)} />
          <Stat label="Completed" value={formatMinutes(analytics.completedMinutes)} />
          <Stat label="Incomplete" value={formatMinutes(analytics.incompleteMinutes)} />
        </div>

        <div className="mt-8">
          <div className="mb-2 flex items-center justify-between text-sm font-semibold">
            <span>Overall completion of planned time</span>
            <span>{ratioPct}%</span>
          </div>
          <div className="h-4 overflow-hidden rounded-full bg-white/80">
            <div
              className="bar-fill h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${Math.min(100, ratioPct)}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {analytics.totals.complete} complete · {analytics.totals.incomplete} incomplete ·{" "}
            {analytics.totals.pending} pending
          </p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="panel rise rounded-[2rem] p-6" style={{ animationDelay: "60ms" }}>
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
            Daily say vs do
          </h2>
          <div className="mt-5 space-y-4">
            {analytics.byDay.length === 0 ? (
              <p className="text-[var(--muted)]">No data yet.</p>
            ) : (
              analytics.byDay.map((day) => (
                <div key={day.date}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold">{day.date}</span>
                    <span className="text-[var(--muted)]">
                      {formatMinutes(day.completedMinutes)} / {formatMinutes(day.plannedMinutes)}
                    </span>
                  </div>
                  <div className="relative h-8 rounded-xl bg-white/75">
                    <div
                      className="absolute inset-y-0 left-0 rounded-xl bg-[var(--line)]/80"
                      style={{ width: `${(day.plannedMinutes / maxDay) * 100}%` }}
                    />
                    <div
                      className="bar-fill absolute inset-y-0 left-0 rounded-xl bg-[var(--accent)]"
                      style={{
                        width: `${(day.completedMinutes / maxDay) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="panel rise rounded-[2rem] p-6" style={{ animationDelay: "120ms" }}>
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
            By subject
          </h2>
          <div className="mt-5 space-y-4">
            {analytics.bySubject.map((row) => (
              <div key={row.subject}>
                <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                  <span className="font-semibold">{SUBJECT_LABELS[row.subject]}</span>
                  <span className="text-[var(--muted)]">
                    {Math.round(row.ratio * 100)}% · {formatMinutes(row.completedMinutes)}/
                    {formatMinutes(row.plannedMinutes)}
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/80">
                  <div
                    className="bar-fill h-full rounded-full bg-[var(--accent-deep)]"
                    style={{ width: `${Math.round(row.ratio * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="panel rise rounded-[2rem] p-6 sm:p-8" style={{ animationDelay: "160ms" }}>
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold">
          Top reasons for incompletion
        </h2>
        {analytics.topIncompleteReasons.length === 0 ? (
          <p className="mt-4 text-[var(--muted)]">
            No incomplete notes yet. Mark a slot incomplete and add a reason to start the
            chart.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {analytics.topIncompleteReasons.map((row, index) => (
              <div key={row.reason}>
                <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                  <span className="font-semibold">
                    {index + 1}. {row.reason}
                  </span>
                  <span className="text-[var(--muted)]">{row.count}×</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/80">
                  <div
                    className="bar-fill h-full rounded-full bg-[var(--warn)]"
                    style={{ width: `${(row.count / maxReason) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/70 px-4 py-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
        {label}
      </p>
      <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold">{value}</p>
    </div>
  );
}
