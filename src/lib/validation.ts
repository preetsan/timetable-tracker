import { z } from "zod";
import { EVENT_CATEGORIES } from "./daily-events";
import { SUBJECTS, STATUSES } from "./types";
import { normalizeTime, overlaps } from "./time";
import type { TimetableEntry } from "./types";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const timeField = z
  .string()
  .trim()
  .transform(normalizeTime)
  .refine((value) => timeRegex.test(value), {
    message: "Time must be HH:MM",
  });

export const eventInput = z.object({
  date: z.iso.date(),
  category: z.enum(EVENT_CATEGORIES),
  startTime: timeField,
  endTime: timeField.nullable(),
  notes: z.string().trim().max(500),
}).superRefine(({ category, startTime, endTime }, ctx) => {
  let message: string | undefined;
  if (category === "Wake-up" && endTime) message = "Wake-up takes a single time";
  else if (category === "Sleep" && !endTime) message = "Enter when you woke up";
  else if (endTime && (endTime === startTime || (category !== "Sleep" && endTime < startTime))) {
    message = "End time must be after start time";
  }
  if (message) ctx.addIssue({ code: "custom", path: ["endTime"], message });
});

export const entryInputSchema = z
  .object({
    date: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
    subject: z.enum(SUBJECTS, { message: "Choose a subject" }),
    startTime: timeField,
    endTime: timeField,
    description: z
      .string()
      .trim()
      .min(3, "Description needs at least 3 characters")
      .max(280, "Description is too long"),
    status: z.enum(STATUSES).default("pending"),
    incompleteNotes: z.string().trim().max(500).optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (value.endTime <= value.startTime) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time",
      });
    }

    if (value.status === "incomplete") {
      const notes = value.incompleteNotes?.trim() ?? "";
      if (notes.length < 3) {
        ctx.addIssue({
          code: "custom",
          path: ["incompleteNotes"],
          message: "Add a short note explaining why this was incomplete",
        });
      }
    }
  });

export const assessmentNotesSchema = z.string().trim().max(500, "Assessment notes must be 500 characters or fewer");

export const assessmentUpdateSchema = z.strictObject({
  assessmentNotes: assessmentNotesSchema.optional(),
  assessed: z.boolean().optional(),
}).refine(
  ({ assessmentNotes, assessed }) => assessmentNotes !== undefined || assessed !== undefined,
  "Provide an assessment status or notes",
);

export const statusUpdateSchema = z
  .object({
    status: z.enum(STATUSES),
    assessmentNotes: assessmentNotesSchema.optional(),
    incompleteNotes: z.string().trim().max(500).optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (value.status === "incomplete") {
      const notes = value.incompleteNotes?.trim() ?? "";
      if (notes.length < 3) {
        ctx.addIssue({
          code: "custom",
          path: ["incompleteNotes"],
          message: "Notes are required when marking incomplete",
        });
      }
    }
  });

export const searchSchema = z.object({
  q: z.string().optional().default(""),
  date: z.string().regex(dateRegex).optional(),
  subject: z.enum(SUBJECTS).optional(),
  status: z.enum(STATUSES).optional(),
  from: z.string().regex(dateRegex).optional(),
  to: z.string().regex(dateRegex).optional(),
});

export function findOverlapConflict<T extends Pick<TimetableEntry, "id" | "date" | "startTime" | "endTime">>(
  entries: T[],
  candidate: {
    date: string;
    startTime: string;
    endTime: string;
    id?: string;
  },
): T | undefined {
  return entries.find(
    (entry) =>
      entry.date === candidate.date &&
      entry.id !== candidate.id &&
      overlaps(
        entry.startTime,
        entry.endTime,
        candidate.startTime,
        candidate.endTime,
      ),
  );
}

export const TRANSCRIBABLE_SCAN_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_SCAN_TYPES = new Set([
  ...TRANSCRIBABLE_SCAN_TYPES,
  "image/heic",
  "image/heif",
  "application/pdf",
]);

export const MAX_SCAN_BYTES = 5 * 1024 * 1024;

const EXT_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".pdf": "application/pdf",
};

/** Prefer browser MIME; fall back to extension (mobile cameras often omit type). */
export function resolveScanMimeType(fileName: string, mimeType: string): string {
  const direct = mimeType.trim().toLowerCase();
  if (direct && ALLOWED_SCAN_TYPES.has(direct)) {
    return direct === "image/jpg" ? "image/jpeg" : direct;
  }
  const ext = fileName.includes(".")
    ? `.${fileName.split(".").pop()!.toLowerCase()}`
    : "";
  return EXT_MIME[ext] ?? direct;
}
