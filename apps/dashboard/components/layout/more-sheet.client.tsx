"use client";

import { useMemo } from "react";
import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar.store";
import type { AccountNavData } from "../dashboard/account-nav.lib";
import type { NavFeature, ResolvedLink } from "../dashboard/sidebar.config";
import { PlanBadge } from "../dashboard/plan-badge";
import { moreSheetEntries } from "./bottom-nav.lib";

const CARD = "flex min-w-0 flex-col gap-1 rounded-[18px] border border-(--s-line) bg-(--s-surface) p-2.5";
const CARD_HEAD =
  "flex min-h-10 items-center gap-2.5 rounded-xl px-2 text-[13.5px] font-bold text-(--s-ink) no-underline transition-colors duration-150 hover:bg-(--s-hover) [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-(--s-primary)";
const SUB_LINK =
  "flex min-h-9 items-center rounded-[10px] px-2 text-[12.5px] text-(--s-body) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)";
const ROW =
  "flex min-h-11 items-center gap-[11px] rounded-xl px-3 text-[13.5px] font-medium text-(--s-body) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-(--s-subtle)";

/**
 * The phone's More tab (owner, 2026-12-13, F-145): a grid of the sections that
 * have no tab (Customers, Marketing, Insights, Online store, Apps, Store
 * settings) with their pages, then the account block. Built from the sidebar
 * config, so the two never disagree. "Full menu" opens the drawer, which also
 * holds the store switcher and the profile menu.
 */
export function MoreSheet({
  open,
  onOpenChange,
  storeId,
  features,
  reportsLocked,
  account,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storeId: string | null;
  features: Partial<Record<NavFeature, boolean>>;
  /** The seller's plan lacks the paid reports (F-204). */
  reportsLocked: boolean;
  account: AccountNavData;
}) {
  const t = useTranslations();
  const setSidebarOpen = useSidebarStore((state) => state.setMobileOpen);
  const { sections, account: accountLinks } = useMemo(() => moreSheetEntries(storeId, features, reportsLocked), [storeId, features, reportsLocked]);
  const close = () => onOpenChange(false);

  const accountRow = (link: ResolvedLink) => {
    const Icon = link.icon;
    const wallet = link.slot === "wallet";
    const daysLeft = wallet ? account.trialDaysLeft : 0;
    return (
      <li key={link.href}>
        <Link
          href={link.href}
          onClick={close}
          {...(link.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className={ROW}
        >
          {Icon && <Icon aria-hidden />}
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate">{t(`nav.${link.key}`)}</span>
            {daysLeft > 0 && (
              <span className="truncate text-[11.5px] font-normal text-(--s-subtle)">{t("nav.trialDaysLeft", { days: daysLeft })}</span>
            )}
          </span>
          {wallet && account.walletBalance && (
            <bdi
              className={cn(
                "shrink-0 font-montserrat text-[13px] font-bold tabular-nums",
                account.walletNegative ? "text-destructive" : "text-(--s-ink)",
              )}
            >
              {account.walletBalance}
            </bdi>
          )}
          {link.newTab && <span className="sr-only"> ({t("nav.opensNewTab")})</span>}
        </Link>
      </li>
    );
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={t("bottomNav.moreTitle")} width={560} className="max-h-[85dvh] overflow-y-auto">
      <nav aria-label={t("bottomNav.moreTitle")} className="flex flex-col gap-4">
        {/* Empty for a seller with no store (every section is a store page): hidden, so no extra gap. */}
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 empty:hidden max-[360px]:grid-cols-1">
          {sections.map((entry) => {
            const Icon = entry.icon;
            const label = t(`nav.${entry.key}`);
            if (entry.kind === "link") {
              return (
                <li key={entry.key} className={CARD}>
                  <Link href={entry.href} onClick={close} className={CARD_HEAD}>
                    {Icon && <Icon aria-hidden />}
                    <span className="min-w-0 truncate">{label}</span>
                  </Link>
                </li>
              );
            }
            return (
              <li key={entry.key} className={cn(CARD, "col-span-2 max-[360px]:col-span-1")}>
                {/* The section's first page; its pages follow as small links. */}
                <Link href={entry.href ?? entry.items[0]!.href} onClick={close} className={CARD_HEAD}>
                  <entry.icon aria-hidden />
                  <span className="min-w-0 truncate">{label}</span>
                </Link>
                <ul className="m-0 grid list-none grid-cols-2 gap-x-1 p-0">
                  {entry.items
                    .filter((item) => !item.disabled)
                    .map((item) => (
                      <li key={item.href} className="min-w-0">
                        <Link href={item.href} onClick={close} className={cn(SUB_LINK, "gap-1.5")}>
                          <span className="truncate">{t(`nav.${item.key}`)}</span>
                          {item.planBadge && <PlanBadge plan={item.planBadge} />}
                        </Link>
                      </li>
                    ))}
                </ul>
              </li>
            );
          })}
        </ul>

        {accountLinks.length > 0 && (
          <section aria-labelledby="more-account-title" className="flex flex-col gap-1">
            <h3 id="more-account-title" className="px-3 text-[11.5px] font-bold text-(--s-faint)">
              {t("nav.sectionAccount")}
            </h3>
            <ul className="m-0 flex list-none flex-col gap-px p-0">{accountLinks.map(accountRow)}</ul>
          </section>
        )}

        <button
          type="button"
          onClick={() => {
            close();
            setSidebarOpen(true);
          }}
          className={cn(ROW, "w-full cursor-pointer border border-(--s-line) bg-transparent text-start")}
        >
          <Menu aria-hidden />
          {t("bottomNav.fullMenu")}
        </button>
      </nav>
    </Modal>
  );
}
