"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { useLocale, useTranslations } from "next-intl";
import { Bell, Check, ChevronDown, Languages, LogOut, Moon, Plus, Store, Sun, UserCog, UserPlus } from "lucide-react";
import { AnchoredSheet, Toggle } from "@/components/seller-ui";
import { PlanBadge } from "@/components/dashboard/plan-badge";
import { StoreList, useStoreSwitch } from "@/components/dashboard/store-switcher.client";
import { StoreLogo } from "@/components/stores/store-logo.client";
import { useTransition } from "@/hooks/use-transition";
import { Link, usePathname } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { logoutWithDevice, switchAccountWithDevice } from "@/lib/auth/logout-with-device.client";
import { storeIdFromPath } from "@/lib/navigation/storeless-routes.lib";
import { cn } from "@/lib/utils";
import type { AccountMenuData } from "./account-menu.server";
import { InstallAppButton } from "./install-app-button.client";
import { useSwitchLocale } from "./use-switch-locale.client";

const ROW =
  "flex min-h-(--s-h-md) w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-start text-[13px] font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) disabled:cursor-wait disabled:opacity-60 max-[600px]:min-h-11 [&_svg]:size-[18px] [&_svg]:shrink-0";
const SECTION = "flex flex-col border-t border-(--s-line-soft) p-2";
/** The round icon of the language and theme rows. */
const ROUND = "grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-ink";

/** Each language in its own name, so whoever needs it can read it. */
const LANGUAGES: { value: AppLocale; label: string }[] = [
  { value: "ar", label: "العربية" },
  { value: "en", label: "English" },
];

/**
 * The account menu at the end of the top bar (owner, 2026-12-30; it was the
 * store menu at the top of the sidebar): the current store with the plan, the
 * other stores, profile, notifications, language, theme, install app, another
 * account and sign out.
 */
export function AccountMenu({ data, phoneAlerts }: { data: AccountMenuData; /** Push is set up: its settings page exists. */ phoneAlerts: boolean }) {
  const t = useTranslations("nav");
  const tRoles = useTranslations("staffRoles");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { email, seller, stores, shared, maxStores } = data;

  // Like the sidebar: on a /stores/<id>/… page the address says which store is open.
  const currentId = storeIdFromPath(pathname, [...stores, ...shared].map((s) => s.id)) ?? data.selectedStoreId;
  const own = stores.find((s) => s.id === currentId) ?? null;
  const sharedStore = own ? null : (shared.find((s) => s.id === currentId) ?? null);
  const { switchTo, isPending } = useStoreSwitch({ currentId, onShared: sharedStore !== null });

  const name = own?.name || sharedStore?.name || seller?.name || email || t("vendor");
  const logoUrl = own ? own.logoUrl : sharedStore ? null : (seller?.logoUrl ?? null);
  const close = () => setOpen(false);
  const canCreate = stores.length < maxStores;
  // Alerts belong to the seller's account, so the page opens in one of their own stores.
  const alertsStore = own ?? stores[0] ?? null;

  return (
    <AnchoredSheet
      open={open}
      onOpenChange={setOpen}
      label={t("accountMenu")}
      className="max-h-[calc(100dvh-80px)] w-[300px]"
      trigger={
        <button
          type="button"
          disabled={isPending}
          aria-label={`${t("accountMenu")}: ${name}`}
          className="group flex h-(--s-h-md) shrink-0 cursor-pointer items-center gap-2 rounded-full border border-(--s-field) bg-(--s-surface) p-[3px] text-start transition-[border-color,box-shadow] duration-150 hover:border-(--s-outline) aria-expanded:border-(--s-primary) aria-expanded:shadow-[0_0_0_3px_var(--s-focus-soft)] disabled:opacity-60 max-[1020px]:size-10 max-[1020px]:justify-center max-[600px]:size-9 min-[1021px]:pe-3"
        >
          <StoreLogo name={name} logoUrl={logoUrl} className="size-[30px] rounded-full border-0 *:rounded-full" />
          <span className="max-w-[140px] truncate text-[13px] font-semibold text-(--s-ink) max-[1020px]:hidden">{name}</span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-(--s-subtle) transition-transform duration-150 group-aria-expanded:rotate-180 max-[1020px]:hidden" />
        </button>
      }
    >
      <div className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <StoreLogo name={name} logoUrl={logoUrl} className="size-11 rounded-full *:rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <p className="max-w-full truncate text-[14px] font-bold leading-snug text-(--s-ink)">{name}</p>
            {email && email !== name && (
              <p dir="ltr" className="max-w-full truncate text-[12.5px] text-(--s-subtle)">
                {email}
              </p>
            )}
            <div className="mt-1.5 empty:hidden">
              {/* The plan is the seller's own, so not on a store someone shared with them. */}
              {sharedStore ? (
                <span className="text-[11.5px] font-semibold text-(--s-muted)">{t("sharedRole", { role: tRoles(sharedStore.role) })}</span>
              ) : (
                seller && <PlanBadge plan={seller.plan} />
              )}
            </div>
          </div>
        </div>

        <StoreList
          stores={stores.filter((s) => s.id !== currentId)}
          shared={shared.filter((s) => s.id !== currentId)}
          onPick={(store) => {
            close();
            switchTo(store);
          }}
        />

        <div className={SECTION}>
          {seller ? (
            <Link
              href={canCreate ? "/stores?create=1" : "/stores"}
              aria-disabled={!canCreate || undefined}
              className={cn(ROW, !canCreate && "pointer-events-none opacity-60")}
              onClick={close}
            >
              <Plus aria-hidden />
              <span className="flex-1">{t("createStore")}</span>
              <span className="text-xs font-medium text-(--s-subtle) tabular-nums">{t("storeUsage", { count: stores.length, max: maxStores })}</span>
            </Link>
          ) : (
            // Only shared stores (no seller account): signup's store step makes their own account and store.
            <Link href="/signup" className={ROW} onClick={close}>
              <Plus aria-hidden />
              {t("createOwnStore")}
            </Link>
          )}
          <Link href="/stores" className={ROW} onClick={close}>
            <Store aria-hidden />
            {t("manageStores")}
          </Link>
        </div>

        {seller && (
          <div className={SECTION}>
            <Link href="/settings/account" className={ROW} onClick={close}>
              <UserCog aria-hidden />
              {t("profileAccount")}
            </Link>
            {phoneAlerts && alertsStore && (
              <Link href={`/stores/${alertsStore.id}/settings/notifications`} className={ROW} onClick={close}>
                <Bell aria-hidden />
                {t("notificationSettings")}
              </Link>
            )}
          </div>
        )}

        <div className={SECTION}>
          <LanguageRow />
          <ThemeRow />
          <InstallAppButton row />
        </div>

        <SessionRows />
      </div>
    </AnchoredSheet>
  );
}

/** The current language; pressing it shows both. */
function LanguageRow() {
  const t = useTranslations("header");
  const locale = useLocale();
  const { switchTo, isPending } = useSwitchLocale();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={open} disabled={isPending} onClick={() => setOpen(!open)} className={cn(ROW, "min-h-12 px-2")}>
        <span aria-hidden className={ROUND}>
          <Languages />
        </span>
        <span className="flex min-w-0 flex-1 flex-col leading-snug">
          <span className="font-semibold text-(--s-ink)">{t("menuLanguage")}</span>
          <span className="text-xs text-(--s-subtle)">{LANGUAGES.find((l) => l.value === locale)?.label}</span>
        </span>
        <ChevronDown aria-hidden className={cn("text-(--s-subtle) transition-transform duration-150", open && "rotate-180")} />
      </button>
      {open &&
        LANGUAGES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            lang={value}
            aria-pressed={value === locale}
            disabled={isPending}
            onClick={() => (value === locale ? setOpen(false) : switchTo(value))}
            className={cn(ROW, "ps-[52px]")}
          >
            <span className="flex-1">{label}</span>
            {value === locale && <Check aria-hidden className="text-(--s-primary)" />}
          </button>
        ))}
    </>
  );
}

/** Light or dark. Only rendered in the open menu, so the theme is known by then. */
function ThemeRow() {
  const t = useTranslations("header");
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <div className="flex min-h-12 items-center gap-3 rounded-xl px-2 text-[13px] [&_svg]:size-[18px]">
      <span aria-hidden className={ROUND}>
        {dark ? <Moon /> : <Sun />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-snug">
        <span className="font-semibold text-(--s-ink)">{t("menuTheme")}</span>
        <span className="text-xs text-(--s-subtle)">{t(dark ? "themeDark" : "themeLight")}</span>
      </span>
      <Toggle aria-label={t("toggleTheme")} checked={dark} onCheckedChange={(on) => setTheme(on ? "dark" : "light")} />
    </div>
  );
}

/** Another account, and sign out. The menu stays open while it works, so the disabled rows show it; the redirect then leaves the page. */
function SessionRows() {
  const t = useTranslations("nav");
  const [isLeaving, startLeaving] = useTransition();
  return (
    <>
      <div className={SECTION}>
        <p className="px-3 pb-1 pt-1 text-xs font-medium text-(--s-subtle)">{t("switchAccount")}</p>
        <button type="button" disabled={isLeaving} onClick={() => startLeaving(() => switchAccountWithDevice())} className={ROW}>
          <UserPlus aria-hidden />
          {t("signInOther")}
        </button>
      </div>
      <div className={SECTION}>
        <button
          type="button"
          disabled={isLeaving}
          aria-busy={isLeaving || undefined}
          onClick={() => startLeaving(() => logoutWithDevice())}
          className={cn(ROW, "text-destructive hover:bg-destructive-soft hover:text-destructive")}
        >
          <LogOut aria-hidden className="rtl:-scale-x-100" />
          {t("logout")}
        </button>
      </div>
    </>
  );
}
