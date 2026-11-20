"use client";

import { FormEvent, useMemo, useState } from "react";
import { SUBJECTS, SUBJECT_LABELS, type Subject, type TimetableEntry } from "@/lib/types";
import { normalizeTime } from "@/lib/time";

type FieldErrors = Partial<Record<string, string>>;

type EntryFormProps = {
  initial?: Partial<TimetableEntry>;
  submitLabel?: string;
  onSubmit: (payload: {
    date: string;
    subject: Subject;
    startTime: string;
    endTime: string;
    description: string;
  }) => Promise<void>;
  onCancel?: () => void;
};

export function EntryForm({
  initial,
  submitLabel = "Add slot",
  onSubmit,
  onCancel,
}: EntryFormProps) {
  const [date, setDate] = useState(initial?.date ?? "");
  const [subject, setSubject] = useState<Subject | "">(initial?.subject ?? "");
  const [startTime, setStartTime] = useState(initial?.startTime ?? "");
  const [endTime, setEndTime] = useState(initial?.endTime ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const clientErrors = useMemo(() => {
    const next: FieldErrors = {};
    if (!subject) next.subject = "Choose a subject";
    if (!startTime) next.startTime = "Start time is required";
    if (!endTime) next.endTime = "End time is required";
    if (startTime && endTime && endTime <= startTime) {
      next.endTime = "End time must be after start time";
    }
    if (description.trim().length < 3) {
      next.description = "Description needs at least 3 characters";
    }
    if (!date) next.date = "Date is required";
    return next;
  }, [date, subject, startTime, endTime, description]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await onSubmit({
        date,
        subject: subject as Subject,
        startTime: normalizeTime(startTime),
        endTime: normalizeTime(endTime),
        description: description.trim(),
      });
      if (!initial?.id) {
        setSubject("");
        setStartTime("");
        setEndTime("");
        setDescription("");
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save entry");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1.5 text-sm">
          <span className="font-semibold text-[var(--muted)]">Date</span>
          <input
            className="field"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={Boolean(errors.date)}
          />
          {errors.date ? <p className="text-xs text-[var(--danger)]">{errors.date}</p> : null}
        </label>

        <label className="space-y-1.5 text-sm">
          <span className="font-semibold text-[var(--muted)]">Subject</span>
          <select
            className="field"
            value={subject}
            onChange={(e) => setSubject(e.target.value as Subject | "")}
            aria-invalid={Boolean(errors.subject)}
          >
            <option value="">Select subject</option>
            {SUBJECTS.map((item) => (
              <option key={item} value={item}>
                {SUBJECT_LABELS[item]}
              </option>
            ))}
          </select>
          {errors.subject ? (
            <p className="text-xs text-[var(--danger)]">{errors.subject}</p>
          ) : null}
        </label>

        <label className="space-y-1.5 text-sm">
          <span className="font-semibold text-[var(--muted)]">Start</span>
          <input
            className="field"
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            aria-invalid={Boolean(errors.startTime)}
          />
          {errors.startTime ? (
            <p className="text-xs text-[var(--danger)]">{errors.startTime}</p>
          ) : null}
        </label>

        <label className="space-y-1.5 text-sm">
          <span className="font-semibold text-[var(--muted)]">End</span>
          <input
            className="field"
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            aria-invalid={Boolean(errors.endTime)}
          />
          {errors.endTime ? (
            <p className="text-xs text-[var(--danger)]">{errors.endTime}</p>
          ) : null}
        </label>
      </div>

      <label className="block space-y-1.5 text-sm">
        <span className="font-semibold text-[var(--muted)]">Work description</span>
        <textarea
          className="field min-h-24 resize-y"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What do you plan to study in this block?"
          aria-invalid={Boolean(errors.description)}
        />
        {errors.description ? (
          <p className="text-xs text-[var(--danger)]">{errors.description}</p>
        ) : null}
      </label>

      {formError ? (
        <p className="rounded-xl border border-[var(--danger)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
        {onCancel ? (
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
