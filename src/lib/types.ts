export const SUBJECTS = ["chem", "bio", "gp", "maths", "econ"] as const;
export type Subject = (typeof SUBJECTS)[number];

export const SUBJECT_LABELS: Record<Subject, string> = {
  chem: "Chemistry",
  bio: "Biology",
  gp: "General Paper",
  maths: "Mathematics",
  econ: "Economics",
};

export const STATUSES = ["pending", "complete", "incomplete"] as const;
export type CompletionStatus = (typeof STATUSES)[number];

export interface TimetableEntry {
  id: string;
  date: string;
  subject: Subject;
  startTime: string;
  endTime: string;
  description: string;
  status: CompletionStatus;
  incompleteNotes: string;
  assessmentNotes: string;
  assessed: boolean;
  scanId: string | null;
  scanStoredName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DayScan {
  id: string;
  date: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  size: number;
  entryId: string | null;
  uploadedAt: string;
}

export interface AnalyticsSummary {
  plannedMinutes: number;
  completedMinutes: number;
  incompleteMinutes: number;
  pendingMinutes: number;
  sayDoRatio: number;
  bySubject: {
    subject: Subject;
    plannedMinutes: number;
    completedMinutes: number;
    ratio: number;
  }[];
  byDay: {
    date: string;
    plannedMinutes: number;
    completedMinutes: number;
    ratio: number;
  }[];
  topIncompleteReasons: {
    reason: string;
    count: number;
  }[];
  totals: {
    planned: number;
    complete: number;
    incomplete: number;
    pending: number;
  };
}
