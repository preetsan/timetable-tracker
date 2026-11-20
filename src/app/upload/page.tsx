import { ClientOnly } from "@/components/ClientOnly";
import { CollapsiblePanel } from "@/components/CollapsiblePanel";
import { PasteSchedule } from "@/components/PasteSchedule";
import { UploadPanel } from "@/components/UploadPanel";

export default function UploadPage() {
  return (
    <ClientOnly
      fallback={
        <div className="panel rounded-3xl px-5 py-10 text-center text-[var(--muted)]">
          Loading upload…
        </div>
      }
    >
      <div className="space-y-6">
        <UploadPanel />
        <CollapsiblePanel title="Import schedule from text">
          <PasteSchedule />
        </CollapsiblePanel>
      </div>
    </ClientOnly>
  );
}
