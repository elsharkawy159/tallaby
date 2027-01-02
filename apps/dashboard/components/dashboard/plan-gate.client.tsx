"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { getPathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { PlanLockCard } from "./plan-lock-card";
import type { LockedFeature } from "./plan-lock.lib";

/**
 * A page the store owner's plan doesn't have, shown as it looks with a pop-up over it that names
 * the plan. The page under it can't be used, and someone who removes the pop-up in the browser goes
 * to the dashboard's home page on their first press.
 *
 * That only keeps the page tidy, it isn't the lock: whatever is inside reaches the browser. Give it
 * example data (`examples` says so to the seller), never the numbers the plan pays for, and let the
 * server refuse every action.
 */
export function PlanGate({
  feature,
  isOwner,
  examples = false,
  className,
  children,
}: {
  feature: LockedFeature;
  isOwner: boolean;
  /** The page is filled with example data. */
  examples?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("planLock");
  const locale = useLocale();
  const page = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPress = (event: Event) => {
      // No box: the pop-up was deleted or hidden. A press that lands on the page got past the cover.
      const removed = !popup.current || popup.current.getClientRects().length === 0;
      if (!removed && !page.current?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // A full load: React can't be trusted to update a page whose elements were removed by hand.
      window.location.assign(getPathname({ href: "/", locale }));
    };
    // On the document, before anything on the page hears it.
    document.addEventListener("pointerdown", onPress, true);
    document.addEventListener("click", onPress, true);
    return () => {
      document.removeEventListener("pointerdown", onPress, true);
      document.removeEventListener("click", onPress, true);
    };
  }, [locale]);

  return (
    <div className={cn("relative isolate min-h-[420px]", className)}>
      <div className="absolute inset-0 z-10 bg-(--s-surface)/40 px-3 py-10 backdrop-blur-[2px] max-[600px]:py-6">
        <div ref={popup} role="dialog" aria-labelledby={`plan-lock-${feature}`} className="sticky top-24 mx-auto max-w-[460px] rounded-(--s-r-card) bg-(--s-surface) shadow-(--s-shadow-pop) max-[600px]:rounded-[20px]">
          <PlanLockCard feature={feature} isOwner={isOwner} note={examples ? t("examples") : undefined} />
        </div>
      </div>
      <div ref={page} inert>
        {children}
      </div>
    </div>
  );
}
