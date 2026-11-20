"use client";

import { RowActionIcon } from "./RowActionIcon";

import { useEffect, useState, type FormEvent } from "react";
import { EVENT_CATEGORIES, type DailyEvent } from "@/lib/daily-events";

const emptyDraft = {
  category: "" as DailyEvent["category"] | "",
  startTime: "",
  endTime: "",
  notes: "",
};

export function DailyEvents({ date }: { date: string }) {
  const [events, setEvents] = useState<DailyEvent[]>([]);
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/events?date=${encodeURIComponent(date)}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setEvents(data.events);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Could not load events");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [date]);

  function resetForm() {
    setDraft(emptyDraft);
    setEditingId(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch(editingId ? `/api/events?id=${editingId}` : "/api/events", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          date,
          endTime: draft.category === "Wake-up" ? null : draft.endTime || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const updated: DailyEvent = data.event;
      setEvents((current) =>
        [...current.filter((item) => item.id !== updated.id), updated]
          .sort((first, second) => first.startTime.localeCompare(second.startTime)),
      );
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save event");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this daily event?")) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/events?id=${id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setEvents((current) => current.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete event");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {loading && <p role="status" className="text-sm text-[var(--muted)]">Loading events…</p>}
      {!loading && events.length === 0 && <p className="text-sm text-[var(--muted)]">No events scheduled for this day.</p>}
      {events.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-[var(--line)]" tabIndex={0} role="region" aria-label="Daily events table">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="bg-white/75">
              <tr>
                {["Time", "Event", "Notes", "Actions"].map((label) => (
                  <th key={label} scope="col" className="px-3 py-2">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {events.map((item) => (
                <tr key={item.id} className="border-t border-[var(--line)] align-top">
                  <td className="whitespace-nowrap px-3 py-2">
                    {item.startTime}{item.endTime && ` – ${item.endTime}`}
                    {item.endTime && item.endTime < item.startTime && (
                      <span className="block text-xs text-[var(--muted)]">Ends next day</span>
                    )}
                  </td>
                  <th scope="row" className="px-3 py-2">{item.category}</th>
                  <td className="max-w-72 whitespace-pre-wrap px-3 py-2 [overflow-wrap:anywhere]">{item.notes || "—"}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className="btn btn-ghost !px-2 !py-1" disabled={saving} aria-label={`Edit ${item.category} at ${item.startTime}`} title="Edit event" onClick={() => {
                        setEditingId(item.id);
                        setDraft({ category: item.category, startTime: item.startTime, endTime: item.endTime ?? "", notes: item.notes });
                        setError("");
                      }}>
                        <RowActionIcon action="edit" />
                      </button>
                      <button type="button" className="btn btn-ghost !px-2 !py-1" disabled={saving} aria-label={`Delete ${item.category} at ${item.startTime}`} title="Delete event" onClick={() => void remove(item.id)}>
                        <RowActionIcon action="delete" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form className="space-y-3" onSubmit={save}>
        <fieldset disabled={saving || loading} className="space-y-3">
          <legend className="mb-2 font-semibold">{editingId ? "Edit event" : "Add an event"}</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span>Category</span>
              <select className="field" required value={draft.category} onChange={(event) => {
                const category = event.target.value as typeof draft.category;
                setDraft({ ...draft, category, endTime: category === "Wake-up" ? "" : draft.endTime });
              }}>
                <option value="">Choose a category</option>
                {EVENT_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span>{draft.category === "Wake-up" ? "Wake-up time" : draft.category === "Sleep" ? "Bedtime" : "Start time"}</span>
              <input className="field" type="time" required value={draft.startTime} onChange={(event) => setDraft({ ...draft, startTime: event.target.value })} />
            </label>
            {draft.category !== "Wake-up" && (
              <label className="space-y-1 text-sm">
                <span>{draft.category === "Sleep" ? "Wake-up time" : "End time (optional)"}</span>
                <input className="field" type="time" required={draft.category === "Sleep"} value={draft.endTime} onChange={(event) => setDraft({ ...draft, endTime: event.target.value })} />
              </label>
            )}
          </div>
          <label className="block space-y-1 text-sm">
            <span>Notes (optional)</span>
            <textarea className="field resize-y" rows={2} maxLength={500} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
          </label>
          {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary">{saving ? "Saving…" : editingId ? "Save changes" : "Add event"}</button>
            {editingId && <button type="button" className="btn btn-ghost" onClick={resetForm}>Cancel</button>}
          </div>
        </fieldset>
      </form>
    </div>
  );
}
