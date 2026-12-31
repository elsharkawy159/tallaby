"use client";

import { useTransition } from "@/hooks/use-transition";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Users } from "lucide-react";
import type { StaffPermission, StaffRole } from "@workspace/lib/staff";
import { staffLandingPath } from "@/lib/staff/staff-access.lib";
import { cn } from "@/lib/utils";
import { StoreLogo } from "@/components/stores/store-logo.client";
import { selectStore } from "./store-switcher.server";

export type SwitcherStore = {
  id: string;
  name: string;
  subdomain: string;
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
  /** The owner's plan lacks the paid reports (F-204): their menu links show a plan pill. */
  reportsLocked?: boolean;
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

/** Live, offline, never published or archived: a coloured dot, its word for screen readers and on hover. */
function StoreStatus({ store }: { store: SwitcherStore }) {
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
    <span title={label} className="inline-flex">
      <span aria-hidden className={cn("size-[7px] shrink-0 rounded-full", STATUS_DOT[state])} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * Moves to another store. It only changes which store the store-scoped links
 * open; on a store page it moves to the same page of the new store. A store
 * shared with the user (F-09c) opens on its own page.
 */
export function useStoreSwitch({ currentId, onShared }: { currentId: string | null; /** The open store is one shared with the user. */ onShared: boolean }) {
  const tLost = useTranslations("common.lostRequest");
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const switchTo = (store: SwitcherStore | SharedSwitcherStore) =>
    startTransition(async () => {
      const result = await selectStore(store.id);
      if (!result.success) {
        // The store was deleted, or is no longer shared with this user, while the page was open.
        toast.error(tLost("failed"));
        router.refresh();
        return;
      }
      if ("permissions" in store) {
        router.push(staffLandingPath(store.id, store.permissions));
        return;
      }
      const prefix = `/stores/${currentId}`;
      if (onShared) {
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

  return { switchTo, isPending };
}

const STORE_ROW =
  "flex min-h-(--s-h-md) w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 text-start transition-colors duration-150 hover:bg-(--s-hover) disabled:cursor-not-allowed disabled:opacity-60 max-[600px]:min-h-11";
const LIST_TITLE = "px-3 pb-1 pt-1 text-xs font-medium text-(--s-subtle)";

/** The account menu's other stores: the seller's own, then the ones shared with them (F-09c). Nothing with no other store. */
export function StoreList({
  stores,
  shared,
  onPick,
}: {
  stores: SwitcherStore[];
  shared: SharedSwitcherStore[];
  onPick: (store: SwitcherStore | SharedSwitcherStore) => void;
}) {
  const t = useTranslations("nav");
  const tRoles = useTranslations("staffRoles");
  if (stores.length === 0 && shared.length === 0) return null;
  return (
    <div className="flex max-h-[34dvh] flex-col overflow-y-auto border-t border-(--s-line-soft) p-2 [scrollbar-width:thin]">
      {stores.length > 0 && <p className={LIST_TITLE}>{t("switchStore")}</p>}
      {stores.map((store) => (
        <button key={store.id} type="button" disabled={store.status === "archived"} onClick={() => onPick(store)} className={STORE_ROW}>
          <StoreLogo name={store.name} logoUrl={store.logoUrl} className="size-7 rounded-full *:rounded-full" />
          <span className="flex min-w-0 flex-1 text-[13px] font-semibold text-(--s-ink)">
            <bdi className="truncate">{store.name}</bdi>
          </span>
          <StoreStatus store={store} />
        </button>
      ))}
      {shared.length > 0 && <p className={LIST_TITLE}>{t("sharedWithYou")}</p>}
      {shared.map((store) => (
        <button key={store.id} type="button" disabled={store.status === "archived"} onClick={() => onPick(store)} className={STORE_ROW}>
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-(--s-fill) text-(--s-muted)">
            <Users className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 text-[13px] font-semibold text-(--s-ink)">
            <bdi className="truncate">{store.name}</bdi>
          </span>
          <span className="shrink-0 text-[11.5px] font-semibold text-(--s-subtle)">{tRoles(store.role)}</span>
        </button>
      ))}
    </div>
  );
}
