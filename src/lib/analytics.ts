import type { AnalyticsSummary, Subject, TimetableEntry } from "./types";
import { SUBJECTS } from "./types";
import { minutesBetween } from "./time";

function normalizeReason(notes: string): string {
  const cleaned = notes.trim().replace(/\s+/g, " ");
  if (!cleaned) return "No reason given";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function buildAnalytics(entries: TimetableEntry[]): AnalyticsSummary {
  let plannedMinutes = 0;
  let completedMinutes = 0;
  let incompleteMinutes = 0;
  let pendingMinutes = 0;

  const subjectMap = new Map<
    Subject,
    { plannedMinutes: number; completedMinutes: number }
  >();
  for (const subject of SUBJECTS) {
    subjectMap.set(subject, { plannedMinutes: 0, completedMinutes: 0 });
  }

  const dayMap = new Map<
    string,
    { plannedMinutes: number; completedMinutes: number }
  >();
  const reasonMap = new Map<string, number>();

  let planned = 0;
  let complete = 0;
  let incomplete = 0;
  let pending = 0;

  for (const entry of entries) {
    const mins = Math.max(0, minutesBetween(entry.startTime, entry.endTime));
    plannedMinutes += mins;
    planned += 1;

    const subjectStats = subjectMap.get(entry.subject)!;
    subjectStats.plannedMinutes += mins;

    const dayStats = dayMap.get(entry.date) ?? {
      plannedMinutes: 0,
      completedMinutes: 0,
    };
    dayStats.plannedMinutes += mins;

    if (entry.status === "complete") {
      completedMinutes += mins;
      complete += 1;
      subjectStats.completedMinutes += mins;
      dayStats.completedMinutes += mins;
    } else if (entry.status === "incomplete") {
      incompleteMinutes += mins;
      incomplete += 1;
      const reason = normalizeReason(entry.incompleteNotes);
      reasonMap.set(reason, (reasonMap.get(reason) ?? 0) + 1);
    } else {
      pendingMinutes += mins;
      pending += 1;
    }

    dayMap.set(entry.date, dayStats);
  }

  const sayDoRatio =
    plannedMinutes === 0 ? 0 : completedMinutes / plannedMinutes;

  return {
    plannedMinutes,
    completedMinutes,
    incompleteMinutes,
    pendingMinutes,
    sayDoRatio,
    bySubject: SUBJECTS.map((subject) => {
      const stats = subjectMap.get(subject)!;
      return {
        subject,
        plannedMinutes: stats.plannedMinutes,
        completedMinutes: stats.completedMinutes,
        ratio:
          stats.plannedMinutes === 0
            ? 0
            : stats.completedMinutes / stats.plannedMinutes,
      };
    }),
    byDay: [...dayMap.entries()]
      .map(([date, stats]) => ({
        date,
        plannedMinutes: stats.plannedMinutes,
        completedMinutes: stats.completedMinutes,
        ratio:
          stats.plannedMinutes === 0
            ? 0
            : stats.completedMinutes / stats.plannedMinutes,
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    topIncompleteReasons: [...reasonMap.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
      .slice(0, 8),
    totals: { planned, complete, incomplete, pending },
  };
}
