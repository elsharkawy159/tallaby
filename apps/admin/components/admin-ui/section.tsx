import { Suspense, type ReactNode } from "react";
import { SectionBoundary } from "./section.client";

/**
 * A part of a page that streams on its own and fails on its own: `fallback`
 * while it loads, `error` with Try again when it can't. Key it by whatever its
 * data depends on (the period, the tab), like a `<Suspense>`.
 */
export function Section({ fallback, error, children }: { fallback: ReactNode; error: string; children: ReactNode }) {
  return (
    <SectionBoundary message={error}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </SectionBoundary>
  );
}
