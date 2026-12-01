"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, LayoutGridIcon, StoreIcon, TagIcon } from "lucide-react";
import { souqHref } from "@/lib/souq/souq-links.lib";
import { souqBottomNavTab, type SouqBottomNavTab } from "@/lib/souq/souq-nav.lib";
import { souqPublicPath } from "@/lib/souq/souq-seo.lib";
import { openSouqDialog, SOUQ_DRAWER_ID } from "./souq-dialog.client";

const item =
  "flex min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] leading-4 text-(--souq-muted) aria-[current=page]:font-bold aria-[current=page]:text-(--souq-brand) data-[on=true]:font-bold data-[on=true]:text-(--souq-brand)";

/**
 * Phones (< md): الرئيسية · الأقسام · العروض · المتاجر (design proposal §10, O6).
 * Fixed at the bottom with the safe area, plus a spacer of the same height in
 * the flow so the footer is never hidden under it. "الأقسام" opens the drawer.
 * The path may be the public or the internal (ISR) one; both map the same.
 */
export function SouqBottomNav({
  labels,
}: {
  labels: { nav: string; home: string; categories: string; deals: string; stores: string };
}) {
  const { locale, path } = souqPublicPath(usePathname());
  const tab = souqBottomNavTab(path);
  if (tab === "hidden") return null;
  const current = (name: SouqBottomNavTab) => (tab === name ? "page" : undefined);
  return (
    <>
      <div aria-hidden className="h-[calc(3.5rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label={labels.nav}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-(--souq-line) bg-(--souq-panel) pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid h-14 grid-cols-4">
          <Link href={souqHref(locale, "/")} aria-current={current("home")} className={item}>
            <HomeIcon className="size-[22px]" aria-hidden />
            {labels.home}
          </Link>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-controls={SOUQ_DRAWER_ID}
            data-on={tab === "categories"}
            onClick={(event) => openSouqDialog(SOUQ_DRAWER_ID, event.currentTarget)}
            className={item}
          >
            <LayoutGridIcon className="size-[22px]" aria-hidden />
            {labels.categories}
          </button>
          <Link href={souqHref(locale, "/deals")} aria-current={current("deals")} className={item}>
            <TagIcon className="size-[22px]" aria-hidden />
            {labels.deals}
          </Link>
          <Link href={souqHref(locale, "/stores")} aria-current={current("stores")} className={item}>
            <StoreIcon className="size-[22px]" aria-hidden />
            {labels.stores}
          </Link>
        </div>
      </nav>
    </>
  );
}
