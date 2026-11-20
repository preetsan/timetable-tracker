import type { ReactNode } from "react";

export function CollapsiblePanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="panel group rounded-3xl">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-3xl px-4 py-4 font-[family-name:var(--font-display)] text-xl font-bold sm:px-6 [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden="true"
          className="mr-1 size-2.5 shrink-0 rotate-45 border-r-2 border-b-2 transition-transform group-open:rotate-[225deg]"
        />
      </summary>
      <div className="border-t border-[var(--line)] px-4 py-4 sm:px-6 sm:py-5">
        {children}
      </div>
    </details>
  );
}
