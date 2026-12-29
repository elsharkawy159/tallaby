"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronsUpDown, ExternalLink, Plus, Store, Users } from "lucide-react";
import type { StaffPermission, StaffRole } from "@workspace/lib/staff";
import { storeHostname } from "@workspace/lib/storefront";
import { staffLandingPath } from "@/lib/staff/staff-access.lib";
import { AnchoredSheet } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { StoreLogo } from "@/components/stores/store-logo.client";
import { useSidebarStore } from "@/stores/sidebar.store";
import { AccountMenuItems } from "./profile-menu.client";
import { selectStore } from "./store-switcher.server";

export type SwitcherStore = {
  id: string;
  name: string;
  subdomain: string;
  isPrimary: boolean;
  status: string;
  logoUrl: string | null;
  siteStatus: string;
};

/** A store shared with the user (F-09c): no logo, status or link of its owner's account. */
export type SharedSwitcherStore = {
  id: string;
  name: string;
  subdomain: string;
  status: string;
  role: StaffRole;
  permissions: readonly StaffPermission[];
  /** The Website menu shows for this store (the builder is rolled out to its owner, F-09d). */
  storeBuilder?: boolean;
};

const STATUS_DOT: Record<"live" | "offline" | "draft" | "archived", string> = {
  live: "bg-[#16a34a]",
  offline: "bg-[#dc2626]",
  draft: "bg-[#d97706]",
  archived: "bg-(--s-faint)",
};

function storeState(store: SwitcherStore): keyof typeof STATUS_DOT {
  if (store.status === "archived") return "archived";
  if (store.siteStatus === "published") return "live";
  if (store.siteStatus === "unpublished") return "offline";
  return "draft";
}

/** Live, offline, never published or archived: a coloured dot and its word. */
function StoreStatus({ store, withLabel = false }: { store: SwitcherStore; withLabel?: boolean }) {
  const t = useTranslations("storeSiteStatus");
  const tNav = useTranslations("nav");
  const state = storeState(store);
  const label =
    state === "live"
      ? tNav("storeLive")
      : state === "offline"
        ? t("offlineShort")
        : state === "draft"
          ? t("draftShort")
          : tNav("archived");
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-(--s-muted)" title={withLabel ? undefined : label}>
      <span aria-hidden className={cn("size-[7px] shrink-0 rounded-full", STATUS_DOT[state])} />
      {withLabel ? label : <span className="sr-only">{label}</span>}
    </span>
  );
}

const ACTION =
  "flex min-h-(--s-h-md) items-center gap-[11px] rounded-xl px-3 text-[13px] font-medium text-(--s-muted) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) [&_svg]:size-[18px] [&_svg]:shrink-0";

/**
 * The store menu at the top of the sidebar (PLAN.md §7.2): the selected store,
 * the seller's other stores, store actions, then language, dark mode, install
 * app and Log out (owner, 2026-12-14; they were in a menu at the bottom of the
 * sidebar). Picking a store only changes which store the store-scoped links
 * open; on a store page it moves to the same page of the new store. Stores
 * shared with the user are listed apart, "Shared with you" (F-09c), and open
 * on their own page.
 */
export function StoreSwitcher({
  stores,
  shared = [],
  selectedId,
  maxStores,
  ownAccount = true,
  isCollapsed,
}: {
  stores: SwitcherStore[];
  /** Stores shared with the user (F-09c). */
  shared?: SharedSwitcherStore[];
  selectedId: string | null;
  maxStores: number;
  /** False for a user with no seller account (only shared stores): "Create your own store" (signup) instead of "Create store". */
  ownAccount?: boolean;
  isCollapsed: boolean;
}) {
  const t = useTranslations("nav");
  const tRoles = useTranslations("staffRoles");
  const tLost = useTranslations("common.lostRequest");
  const router = useRouter();
  const pathname = usePathname();
  const rtl = useLocale().startsWith("ar");
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const selectedShared = shared.find((s) => s.id === selectedId && !stores.some((own) => own.id === s.id)) ?? null;
  const selectedOwn = selectedShared ? null : (stores.find((s) => s.id === selectedId) ?? stores[0] ?? null);
  const fallbackShared = !selectedShared && !selectedOwn ? (shared[0] ?? null) : null;
  const current = selectedShared ?? fallbackShared;
  const selected: { id: string; name: string; subdomain: string; logoUrl: string | null } | null =
    selectedOwn ?? (current ? { ...current, logoUrl: null } : null);
  if (!selected) return null;

  const close = () => {
    setOpen(false);
    setMobileOpen(false);
  };

  /** The store was deleted, or no longer shared with this user, while the page was open. */
  const notSwitched = () => {
    toast.error(tLost("failed"));
    router.refresh();
  };

  const switchTo = (store: SwitcherStore) => {
    setOpen(false);
    if (store.id === selected.id) return;
    startTransition(async () => {
      const result = await selectStore(store.id);
      if (!result.success) return notSwitched();
      const prefix = `/stores/${selected.id}`;
      if (current) {
        // From a shared store to one of the seller's own: its pages differ, so Home.
        router.push("/");
      } else if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
        router.push(`/stores/${store.id}${pathname.slice(prefix.length)}`);
      } else if (pathname === "/") {
        // Home follows the active store (owner, 2026-11-29): drop its store filter, keep the period.
        const params = new URLSearchParams(window.location.search);
        params.delete("channel");
        const query = params.toString();
        router.replace(query ? `/?${query}` : "/", { scroll: false });
      } else {
        router.refresh();
      }
    });
  };

  const switchToShared = (store: SharedSwitcherStore) => {
    setOpen(false);
    if (store.id === selected.id) return;
    startTransition(async () => {
      const result = await selectStore(store.id);
      if (!result.success) return notSwitched();
      router.push(staffLandingPath(store.id, store.permissions));
    });
  };

  const canCreate = ownAccount && stores.length < maxStores;
  const others = stores.filter((s) => s.id !== selected.id);
  const otherShared = shared.filter((s) => s.id !== selected.id);

  return (
    <AnchoredSheet
      open={open}
      onOpenChange={setOpen}
      label={t("switchStore")}
      side={isCollapsed ? (rtl ? "left" : "right") : "bottom"}
      align="start"
      className="w-[300px] gap-0"
      trigger={
        <button
          type="button"
          disabled={isPending}
          aria-label={t("switchStore")}
          title={isCollapsed ? selected.name : undefined}
          className={cn(
            "flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-(--s-field) bg-(--s-surface) p-2.5 text-start transition-[border-color,box-shadow] duration-150 hover:border-(--s-outline) hover:shadow-[0_6px_18px_rgb(13_55_67/0.06)] aria-expanded:border-(--s-primary) aria-expanded:shadow-[0_0_0_3px_var(--s-focus-soft)] disabled:opacity-60",
            isCollapsed && "justify-center p-1.5",
          )}
        >
          <StoreLogo name={selected.name} logoUrl={selected.logoUrl} className="size-9 rounded-[11px]" />
          {!isCollapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-(length:--s-fs-md) font-bold leading-snug text-(--s-ink)">{selected.name}</span>
                <span dir="ltr" className="block truncate text-start font-montserrat text-[11px] font-medium text-(--s-subtle) rtl:text-end">
                  {storeHostname(selected.subdomain)}
                </span>
              </span>
              <ChevronsUpDown aria-hidden className="size-[15px] shrink-0 text-(--s-faint)" />
            </>
          )}
        </button>
      }
    >
      {/* The selected store. */}
      <div className="p-2 pb-0">
        <div className="flex items-center gap-3 rounded-(--s-r-field) bg-(--s-tint) p-3">
          <StoreLogo name={selected.name} logoUrl={selected.logoUrl} className="size-11 rounded-[13px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-bold leading-snug text-(--s-ink)">{selected.name}</p>
            <p dir="ltr" className="truncate text-start font-montserrat text-[11px] font-medium text-(--s-subtle) rtl:text-end">
              {storeHostname(selected.subdomain)}
            </p>
            {selectedOwn ? (
              <p className="mt-1 flex items-center gap-2">
                <StoreStatus store={selectedOwn} withLabel />
                {selectedOwn.isPrimary && (
                  <span className="text-[11.5px] font-semibold text-(--s-subtle)">{t("primaryStore")}</span>
                )}
              </p>
            ) : current ? (
              <p className="mt-1 text-[11.5px] font-semibold text-(--s-muted)">{t("sharedRole", { role: tRoles(current.role) })}</p>
            ) : null}
          </div>
          {selectedOwn && (
          <a
            href={`/api/stores/${selected.id}/view`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={close}
            aria-label={`${t("viewStore")} (${t("opensNewTab")})`}
            title={t("viewStore")}
            className="grid size-9 shrink-0 place-items-center rounded-[11px] border border-(--s-field) bg-(--s-surface) text-(--s-muted) transition-colors duration-150 hover:border-(--s-outline) hover:text-(--s-ink)"
          >
            <ExternalLink aria-hidden className="size-4" />
          </a>
          )}
        </div>
      </div>

      {/* The other stores. */}
      {others.length > 0 && (
        <div className="max-h-[40dvh] overflow-y-auto px-2 pt-2">
          <p className="px-3 pb-1 pt-1 text-[11.5px] font-bold text-(--s-faint)">{t("switchTo")}</p>
          {others.map((store) => {
            const archived = store.status === "archived";
            return (
              <button
                key={store.id}
                type="button"
                disabled={archived}
                onClick={() => switchTo(store)}
                className="flex min-h-(--s-h-lg) w-full cursor-pointer items-center gap-[11px] rounded-xl px-2 text-start transition-colors duration-150 hover:bg-(--s-hover) disabled:cursor-not-allowed disabled:opacity-60"
              >
                <StoreLogo name={store.name} logoUrl={store.logoUrl} className="size-7 rounded-[9px]" />
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-(--s-ink)">{store.name}</span>
                <StoreStatus store={store} />
              </button>
            );
          })}
        </div>
      )}

      {/* Stores shared with the user (F-09c). */}
      {otherShared.length > 0 && (
        <div className="max-h-[30dvh] overflow-y-auto px-2 pt-2">
          <p className="px-3 pb-1 pt-1 text-[11.5px] font-bold text-(--s-faint)">{t("sharedWithYou")}</p>
          {otherShared.map((store) => {
            const archived = store.status === "archived";
            return (
              <button
                key={store.id}
                type="button"
                disabled={archived}
                onClick={() => switchToShared(store)}
                className="flex min-h-(--s-h-lg) w-full cursor-pointer items-center gap-[11px] rounded-xl px-2 text-start transition-colors duration-150 hover:bg-(--s-hover) disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-[9px] bg-(--s-fill) text-(--s-muted)">
                  <Users className="size-4" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-(--s-ink)">{store.name}</span>
                <span className="shrink-0 text-[11.5px] font-semibold text-(--s-subtle)">{tRoles(store.role)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Store actions. */}
      <div className="flex flex-col p-2">
        {ownAccount && (
        <Link
          href={canCreate ? "/stores?create=1" : "/stores"}
          aria-disabled={!canCreate || undefined}
          className={cn(ACTION, !canCreate && "pointer-events-none opacity-60")}
          onClick={close}
        >
          <Plus aria-hidden />
          <span className="flex-1">{t("createStore")}</span>
          <span className="font-montserrat text-xs font-medium text-(--s-subtle) tabular-nums">
            {t("storeUsage", { count: stores.length, max: maxStores })}
          </span>
        </Link>
        )}
        {/* Only shared stores (no seller account): signup's store step makes their own account and store. */}
        {!ownAccount && (
          <Link href="/signup" className={ACTION} onClick={close}>
            <Plus aria-hidden />
            {t("createOwnStore")}
          </Link>
        )}
        <Link href="/stores" className={ACTION} onClick={close}>
          <Store aria-hidden />
          {t("manageStores")}
        </Link>
      </div>

      <hr className="mx-3 border-(--s-line-soft)" />
      <AccountMenuItems canDeleteAccount={ownAccount} />
    </AnchoredSheet>
  );
}
