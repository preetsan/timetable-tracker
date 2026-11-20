import { Suspense } from "react";
import { DayPlanner } from "@/components/DayPlanner";

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
          Loading timetable…
        </div>
      }
    >
      <DayPlanner />
    </Suspense>
  );
}
