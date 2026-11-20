import { detectSubject } from "./parse-timetable";
import type { DailyEvent } from "./daily-events";
import type { Subject } from "./types";

export type ScheduleKind = Subject | DailyEvent["category"];
export type ScheduleRow = {
  activity: string;
  startTime: string;
  endTime: string;
  kind: ScheduleKind;
};

const clock = String.raw`(\d{1,2}):([0-5]\d)(?:\s*([ap])\.?m\.?)?`;
const range = new RegExp(`^${clock}(?:\\s*(?:[-–—]|to)\\s*${clock})?$`, "i");

function time(hours: number, minutes: string, period?: string) {
  if (hours > 23 || (period && (hours < 1 || hours > 12))) return "";
  const hour = period ? hours % 12 + (period.toLowerCase() === "p" ? 12 : 0) : hours;
  return `${String(hour).padStart(2, "0")}:${minutes}`;
}

function kindFor(activity: string): ScheduleKind {
  const subject = detectSubject(activity);
  if (subject) return subject;
  if (/\bwake[ -]?up\b/i.test(activity)) return "Wake-up";
  if (/\b(sleep|bedtime|go to bed|nap)\b/i.test(activity)) return "Sleep";
  if (/\b(breakfast|lunch|dinner|meal|snack|supper)\b/i.test(activity)) return "Meals";
  if (/\b(exercise|walk|run|gym|workout|jog|sports|swim)\b/i.test(activity)) return "Exercise";
  if (/\b(leisure|relax|gaming|free time|tv)\b/i.test(activity)) return "Leisure";
  return "Other";
}

export function parseSchedule(text: string) {
  const rows: ScheduleRow[] = [];
  const unresolved: string[] = [];
  const sleepSummary = text.match(/^\s*[-*]\s+Sleep:\s*(\d{1,2})\s*(?:hours?|hrs?|h)\b(?:\s+(\d{1,2})\s*(?:minutes?|mins?|m)\b)?/im);
  const sleepMinutes = sleepSummary ? Number(sleepSummary[1]) * 60 + Number(sleepSummary[2] ?? 0) : 0;

  for (const line of text.split(/\r?\n/)) {
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
    if (cells.length < 2) continue;
    const [interval, ...activityParts] = cells;
    const activity = activityParts.join(" | ").replace(/\*\*/g, "").trim();
    if (!activity || /^~~.*~~$/.test(activity) || /^(time|[-:\s]+)$/i.test(interval)) continue;

    const match = interval.replace(/\*\*/g, "").match(range);
    if (!match) {
      unresolved.push(interval + " | " + activity);
      continue;
    }

    const kind = kindFor(activity);
    const startTime = time(Number(match[1]), match[2], match[3] ?? match[6]);
    let endTime = match[4] ? time(Number(match[4]), match[5], match[6] ?? match[3]) : "";
    if (!startTime || (match[4] && !endTime)) {
      unresolved.push(interval + " | " + activity);
      continue;
    }
    if (!endTime && kind === "Sleep" && sleepMinutes > 0 && sleepMinutes < 1440) {
      const [hours, minutes] = startTime.split(":").map(Number);
      const end = (hours * 60 + minutes + sleepMinutes) % 1440;
      endTime = time(Math.floor(end / 60), String(end % 60).padStart(2, "0"));
    }
    rows.push({ activity, startTime, endTime, kind });
  }
  return { rows, unresolved };
}
