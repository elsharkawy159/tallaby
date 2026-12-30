"use client";

import { useRef } from "react";
import { Link } from "@/i18n/navigation";

/** The part of a page that a filter or a form changes. It stays in the document, so the focus can wait on it. */
export function ListRegion({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="region" aria-label={label} data-list-region tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}

/** A link inside a `ListRegion` that disappears once it is followed: the focus moves to the region instead of getting lost. */
export function ListLink(props: Omit<React.ComponentProps<typeof Link>, "scroll" | "onClick">) {
  return <Link {...props} scroll={false} onClick={(event) => event.currentTarget.closest<HTMLElement>("[data-list-region]")?.focus({ preventScroll: true })} />;
}

/** The same for a form inside a `ListRegion` that disappears once it is sent: `hold` as it is sent, `focus` when it worked. */
export function useRegionFocus() {
  const region = useRef<HTMLElement>(null);
  return {
    hold: (form: HTMLFormElement) => void (region.current = form.closest<HTMLElement>("[data-list-region]")),
    focus: () => region.current?.focus({ preventScroll: true }),
  };
}
