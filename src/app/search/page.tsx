import { ClientOnly } from "@/components/ClientOnly";
import { SearchPanel } from "@/components/SearchPanel";

export default function SearchPage() {
  return (
    <ClientOnly
      fallback={
        <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
          Loading search…
        </div>
      }
    >
      <SearchPanel />
    </ClientOnly>
  );
}
