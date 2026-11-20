import { SUBJECTS, type Subject } from "./types";
import { normalizeTime } from "./time";

export type ParsedSlot = {
  subject: Subject;
  startTime: string;
  endTime: string;
  description: string;
};

const SUBJECT_ALIASES: { subject: Subject; patterns: RegExp[] }[] = [
  { subject: "chem", patterns: [/\bchem(?:istry)?\b/i] },
  { subject: "bio", patterns: [/\bbio(?:logy)?\b/i] },
  { subject: "gp", patterns: [/\bg\.?\s*p\.?\b/i, /\bgeneral\s+paper\b/i] },
  {
    subject: "maths",
    patterns: [/\bmaths?\b/i, /\bmathematics\b/i],
  },
  { subject: "econ", patterns: [/\becon(?:omics)?\b/i] },
];

const TIME_TOKEN = String.raw`([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*([ap])\.?m\.?)?`;
const RANGE_RE = new RegExp(
  `${TIME_TOKEN}\\s*[-–—to]+\\s*${TIME_TOKEN}`,
  "i",
);

function toMinutes(hour: number, minute: number, meridiem?: string): number {
  let h = hour;
  if (meridiem) {
    const m = meridiem.toLowerCase();
    if (m === "p" && h < 12) h += 12;
    if (m === "a" && h === 12) h = 0;
  }
  return h * 60 + minute;
}

function minutesToHHMM(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function parseRange(text: string): { startTime: string; endTime: string } | null {
  const match = text.match(RANGE_RE);
  if (!match) return null;

  const start = toMinutes(
    Number(match[1]),
    Number(match[2]),
    match[3],
  );
  const end = toMinutes(
    Number(match[4]),
    Number(match[5]),
    match[6],
  );
  if (end <= start) return null;

  return {
    startTime: normalizeTime(minutesToHHMM(start)),
    endTime: normalizeTime(minutesToHHMM(end)),
  };
}

export function detectSubject(text: string): Subject | null {
  for (const alias of SUBJECT_ALIASES) {
    if (alias.patterns.some((pattern) => pattern.test(text))) {
      return alias.subject;
    }
  }
  return null;
}

function cleanDescription(line: string, subject: Subject): string {
  let text = line
    .replace(RANGE_RE, " ")
    .replace(/\bchem(?:istry)?\b/gi, " ")
    .replace(/\bbio(?:logy)?\b/gi, " ")
    .replace(/\bg\.?\s*p\.?\b/gi, " ")
    .replace(/\bgeneral\s+paper\b/gi, " ")
    .replace(/\bmaths?\b/gi, " ")
    .replace(/\bmathematics\b/gi, " ")
    .replace(/\becon(?:omics)?\b/gi, " ")
    .replace(/[|•·]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length < 3) {
    const labels: Record<Subject, string> = {
      chem: "Chemistry study block",
      bio: "Biology study block",
      gp: "General Paper study block",
      maths: "Mathematics study block",
      econ: "Economics study block",
    };
    return labels[subject];
  }

  return text.slice(0, 280);
}

/**
 * Parse OCR text into timetable slots.
 * Supports lines like: "Maths 08:00-09:30 Vectors chapter"
 */
export function parseTimetableText(raw: string): ParsedSlot[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const slots: ParsedSlot[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const subject = detectSubject(line);
    const range = parseRange(line);
    if (!subject || !range) continue;

    const description = cleanDescription(line, subject);
    const key = `${subject}|${range.startTime}|${range.endTime}|${description.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    slots.push({
      subject,
      startTime: range.startTime,
      endTime: range.endTime,
      description,
    });
  }

  // Fallback: subject on one line, times on next
  if (slots.length === 0) {
    for (let i = 0; i < lines.length - 1; i += 1) {
      const subject = detectSubject(lines[i]);
      const range = parseRange(lines[i + 1]) ?? parseRange(`${lines[i]} ${lines[i + 1]}`);
      if (!subject || !range) continue;
      const description = cleanDescription(`${lines[i]} ${lines[i + 1]}`, subject);
      slots.push({
        subject,
        startTime: range.startTime,
        endTime: range.endTime,
        description,
      });
    }
  }

  return slots.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function isKnownSubject(value: string): value is Subject {
  return (SUBJECTS as readonly string[]).includes(value);
}
