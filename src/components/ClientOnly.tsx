"use client";

import { type ReactNode, useEffect, useState } from "react";

/** Render children only after mount to avoid extension-injected DOM attrs during SSR hydrate. */
export function ClientOnly({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return fallback;
  return children;
}
