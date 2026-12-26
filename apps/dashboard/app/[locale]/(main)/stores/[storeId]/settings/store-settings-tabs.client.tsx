"use client";

import { Fragment, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { StaffPermission } from "@workspace/lib/staff";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { SectionSelect } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { activeStoreSettingsKey, storeSettingsMenu } from "./store-settings-menu.lib";

/**
 * Sections of the old /settings page and the store settings page each one moved to.
 * Not #contact: General has its own section with that id (the store's phone);
 * #support is the Contact page's (the phone Tallaby uses to reach the seller).
 */
const OLD_SETTINGS_ANCHORS: Record<string, string> = {
  policies: "policies",
  "push-alerts": "notifications",
  support: "contact",
};

/*
 * Same type and states as the sidebar's links (Sidebar.tsx NAV_ITEM, owner 2026-11-27): this is
 * a navigation list too. Up to 720px: one dropdown (SectionSelect, owner 2026-12-13). Up to 1100px:
 * a pill row that scrolls sideways, each group opened by its small label. From 1100px: a vertical
 * list beside the page, in groups under small headings.
 */
const ITEM =
  "inline-flex min-h-(--s-h-nav) shrink-0 items-center gap-[11px] whitespace-nowrap rounded-full px-3.5 py-[7px] text-[12.5px] font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) aria-[current=page]:bg-primary aria-[current=page]:font-bold aria-[current=page]:text-primary-foreground aria-[current=page]:shadow-(--s-shadow-nav) min-[1100px]:flex min-[1100px]:w-full min-[1100px]:rounded-xl min-[1100px]:px-3 [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-(--s-subtle) aria-[current=page]:[&_svg]:text-current";
/* Delete account: the destructive colour, text and icon. */
const DANGER = "text-destructive hover:text-destructive [&_svg]:text-destructive";
/* A group's heading: a small label with a divider before it on the pill row, the sidebar's section heading from 1100px. */
const HEADING =
  "inline-flex shrink-0 items-center whitespace-nowrap ps-3 pe-1 text-[11px] font-bold text-(--s-faint) not-first:ms-1 not-first:border-s not-first:border-(--s-line) min-[1100px]:block min-[1100px]:px-3 min-[1100px]:pb-1.5 min-[1100px]:pt-3.5 min-[1100px]:text-[11.5px] min-[1100px]:first:pt-1.5 min-[1100px]:not-first:ms-0 min-[1100px]:not-first:border-0";

/**
 * The store settings menu in four groups (ROADMAP.md F-145c, docs/dashboard-ux-map.md §9.2):
 * Store: General · Contact · Policies · Languages. Selling: Payments · Checkout · Delivery prices ·
 * Order protection · Tallaby Souq. Online presence: Domain · SEO · Social links · Tracking & pixels ·
 * Store app. Other: Phone alerts · Trash · Delete account. Every item but the last opens inside this
 * settings frame; Languages is General's #languages section. Delete account is the account page
 * /settings/account/delete (owner, 2026-12-13). Plan & usage is in the sidebar's account block,
 * App Center is in the sidebar and Sales pop-up is an app.
 * Contact, policies and phone alerts are seller-account data (moved from the old /settings page, owner
 * 2026-11-27), shown under whichever store is open. Phone alerts only when push is set up.
 */
export function StoreSettingsTabs({
  storeId,
  phoneAlerts,
  staffPermissions = null,
}: {
  storeId: string;
  phoneAlerts: boolean;
  /** In a store shared with the user (F-09d): the role's permissions; only the pages it may open are listed. */
  staffPermissions?: readonly StaffPermission[] | null;
}) {
  const t = useTranslations("storeSettingsMenu");
  const pathname = usePathname();
  const router = useRouter();
  const listRef = useRef<HTMLElement>(null);
  const base = `/stores/${storeId}/settings`;

  // The item list is shared with the command palette (store-settings-menu.lib.ts).
  const groups = storeSettingsMenu(storeId, { phoneAlerts, staff: staffPermissions ? { permissions: staffPermissions } : null }).map((group) => ({
    label: t(`groups.${group.key}`),
    items: group.items.map((item) => ({ key: item.key, href: item.href, label: t(item.key), icon: item.icon, danger: item.danger })),
  }));
  const items = groups.flatMap((group) => group.items);
  const activeKey = activeStoreSettingsKey(items, pathname);

  // Old /settings#… links land on General (the /settings redirect keeps the hash): send them on.
  useEffect(() => {
    if (pathname !== base) return;
    const page = OLD_SETTINGS_ANCHORS[window.location.hash.slice(1)];
    if (page && (page !== "notifications" || phoneAlerts)) router.replace(`${base}/${page}`);
  }, [pathname, base, phoneAlerts, router]);

  // On the pill row, keep the active item in view (sideways only: scrollIntoView would also move the page).
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2, behavior: "auto" });
  }, [activeKey]);

  return (
    <>
      {/* Phones: the same groups and items in one dropdown; picking one opens it. */}
      <div className="sticky top-2 z-20 min-[721px]:hidden">
        <SectionSelect
          label={t("label")}
          value={activeKey}
          onValueChange={(key) => {
            const item = items.find((entry) => entry.key === key);
            if (item) router.push(item.href);
          }}
          groups={groups.map((group) => ({
            label: group.label,
            options: group.items.map(({ key, label, icon, danger }) => ({ value: key, label, icon, danger })),
          }))}
        />
      </div>
      <nav
        ref={listRef}
        aria-label={t("label")}
        className={cn(
          "sticky top-3 z-20 flex gap-1 overflow-x-auto rounded-full border border-(--s-field) bg-(--s-surface) p-1 shadow-[0_6px_18px_rgb(13_55_67/0.04)] [scrollbar-width:none] max-[1020px]:top-2 max-[720px]:hidden [&::-webkit-scrollbar]:hidden",
          "min-[1100px]:top-7 min-[1100px]:flex-col min-[1100px]:gap-px min-[1100px]:overflow-visible min-[1100px]:rounded-[18px] min-[1100px]:p-2",
        )}
      >
        {groups.map((group) => (
          <Fragment key={group.label}>
            <span aria-hidden className={HEADING}>
              {group.label}
            </span>
            {group.items.map(({ key, href, label, icon: Icon, danger }) => (
              <Link key={key} href={href} aria-current={key === activeKey ? "page" : undefined} className={cn(ITEM, danger && DANGER)}>
                <Icon aria-hidden />
                <span className="min-w-0 truncate">{label}</span>
              </Link>
            ))}
          </Fragment>
        ))}
      </nav>
    </>
  );
}
