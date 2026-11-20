import { ClientOnly } from "@/components/ClientOnly";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";

export default function AnalyticsPage() {
  return (
    <ClientOnly
      fallback={
        <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
          Loading analytics…
        </div>
      }
    >
      <AnalyticsDashboard />
    </ClientOnly>
  );
}
