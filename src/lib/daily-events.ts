export const EVENT_CATEGORIES = ["Exercise", "Meals", "Leisure", "Sleep", "Wake-up", "Other"] as const;

export interface DailyEvent {
  id: string;
  date: string;
  category: (typeof EVENT_CATEGORIES)[number];
  startTime: string;
  endTime: string | null;
  notes: string;
}
