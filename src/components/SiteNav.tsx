"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Today" },
  { href: "/search", label: "Search" },
  { href: "/upload", label: "Upload" },
  { href: "/analytics", label: "Analytics" },
];

export function SiteNav() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header className="border-b border-[var(--line)]/70 bg-white/55 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="group inline-flex items-baseline gap-3">
          <span className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-[var(--ink)] transition-colors group-hover:text-[var(--accent)]">
            Student Time Table
          </span>
          <span className="hidden text-sm text-[var(--muted)] sm:inline">
            study timetable tracker
          </span>
        </Link>
        <nav className="flex flex-wrap gap-2">
          {links.map((link) => {
            const active =
              mounted &&
              (link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--muted)] hover:bg-white/80 hover:text-[var(--ink)]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
