"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronDown,
  ChevronRight,
  Eye,
  Gem,
  PanelRightClose,
  PanelRightOpen,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip";
import { IconButton } from "@/components/seller-ui";
import { HEADER_ROUND_BUTTON } from "@/components/layout/header-button.lib";
import { useSidebarStore } from "@/stores/sidebar.store";
import type { AccountNavData } from "./account-nav.lib";
import { ProfileMenu } from "./profile-menu.client";
import { EMPTY_SIDEBAR_COUNTS, type SidebarCounts } from "./sidebar.types";
import {
  SIDEBAR_CONFIG,
  findActiveHref,
  isGroupActive,
  resolveSidebar,
  type NavFeature,
  type ResolvedEntry,
  type ResolvedGroup,
  type ResolvedLink,
} from "./sidebar.config";
import type { StaffPermission } from "@workspace/lib/staff";
import { StoreSwitcher, type SharedSwitcherStore, type SwitcherStore } from "./store-switcher.client";
import {
  CopyPageLinkButton,
  SupportToolsContext,
  useSupportTools,
} from "./copy-page-link.client";
import { useDrawerSwipe } from "./use-drawer-swipe.client";
import { storeIdFromPath } from "@/lib/navigation/storeless-routes.lib";
import { isStoreSettingsPath } from "@/app/[locale]/(main)/stores/[storeId]/settings/store-settings-menu.lib";
import { CollapsedTip } from "./collapsed-tip.client";
import { SettingsPanel } from "./settings-panel.client";
import { hideUpgradeCard } from "./upgrade-card.lib";

interface SidebarProps {
  /** No first top-up yet: Orders shows a warning (F-68). */
  ordersLocked: boolean;
  /** The smallest top-up ("EGP 300"), shown in the warning's tooltip (owner, 2026-11-18). Null when orders aren't locked. */
  minTopUp: string | null;
  counts: SidebarCounts;
  /** The account block's Wallet: balance and the trial's days left (account-nav.server.ts). */
  account: AccountNavData;
  stores: SwitcherStore[];
  /** Stores shared with the user (F-09c): the store menu lists them; on one, the menu shows only what the role may open. */
  shared?: SharedSwitcherStore[];
  /** A user with no seller account, only shared stores: no "Create store". */
  staffOnly?: boolean;
  selectedStoreId: string | null;
  /** The selected store's public link, for the eye beside the collapse button (owner, 2026-11-27). */
  storeHref: string | null;
  /** The selected store's site is open to visitors: the eye is green, else red. */
  siteLive: boolean;
  maxStores: number;
  features: Partial<Record<NavFeature, boolean>>;
  /** A Tallaby support account (decided on the server): links get a "copy page link" button. */
  supportTools?: boolean;
  /** Phone alerts are set up (VAPID keys set): the Store settings panel lists them. */
  phoneAlerts?: boolean;
  /** The seller is on Free: the bottom of the sidebar shows "Upgrade to Basic". */
  showUpgrade?: boolean;
}

/**
 * The sidebar's two panels (phone drawer: owner, 2026-12-13; desktop: owner, 2026-12-29, F-191):
 * the main list, or the Store settings pages with a back row on top. `animate` is set only when the
 * seller switches panels, so a page that opens on the settings panel doesn't slide it in.
 */
type PanelState = { panel: "main" | "settings"; animate: boolean };

type SettingsNav = PanelState & {
  phoneAlerts: boolean;
  /** The panel's store, when it is one shared with the user (F-09d): the role's permissions. */
  staff: { permissions: readonly StaffPermission[] } | null;
  setPanel: (panel: PanelState["panel"]) => void;
  /** Phone drawer: Store settings only swaps the panel, and picking a page closes the drawer. */
  drawer?: { close: () => void };
};

const MinTopUpContext = createContext<string | null>(null);

/* The design's `.ni` and `.sub a`. */
const NAV_ITEM =
  "flex min-h-(--s-h-nav) w-full cursor-pointer items-center gap-[11px] rounded-xl px-3 py-[5px] text-start text-(length:--s-fs-lead) font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)";
const NAV_ITEM_ACTIVE =
  "bg-primary font-bold text-primary-foreground shadow-(--s-shadow-nav) hover:bg-primary hover:text-primary-foreground";
const NAV_ICON = "size-[18px] shrink-0 text-(--s-subtle)";

export const Sidebar = ({
  ordersLocked,
  minTopUp,
  counts,
  account,
  stores,
  shared = [],
  staffOnly = false,
  selectedStoreId,
  storeHref,
  siteLive,
  maxStores,
  features,
  supportTools = false,
  phoneAlerts = false,
  showUpgrade = false,
}: SidebarProps) => {
  const t = useTranslations();
  const { isCollapsed, toggleCollapse, isMobileOpen, setMobileOpen } =
    useSidebarStore();
  const [upgradeHidden, setUpgradeHidden] = useState(false);
  const pathname = usePathname();
  const closeMobile = () => setMobileOpen(false);
  const drawerRef = useRef<HTMLElement>(null);
  useDrawerSwipe({ drawerRef, open: isMobileOpen, setOpen: setMobileOpen });
  // Close the mobile drawer after navigating.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  // While the drawer is open: Escape closes it and the page behind it does
  // not scroll.
  useEffect(() => {
    if (!isMobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileOpen, setMobileOpen]);

  // On a /stores/<id>/… page the sidebar follows the store in the address (one of
  // the seller's own, F-145d) before the selected-store cookie catches up.
  // Stores shared with the user count too (F-09c).
  const storeIds = useMemo(() => [...stores, ...shared].map((s) => s.id), [stores, shared]);
  const currentStoreId = storeIdFromPath(pathname, storeIds) ?? selectedStoreId;
  // On a shared store the menu shows only what the role may open, never an owner-only page (presentation only).
  const currentShared = stores.some((s) => s.id === currentStoreId)
    ? null
    : (shared.find((s) => s.id === currentStoreId) ?? null);
  const sharedPermissions = currentShared?.permissions ?? null;
  const entries = useMemo(
    () =>
      resolveSidebar(SIDEBAR_CONFIG, {
        storeId: currentStoreId,
        // A shared store's menu: only the Website group's rollout, which is its owner's (F-09d).
        features: sharedPermissions ? { storeBuilder: currentShared?.storeBuilder === true } : features,
        staff: sharedPermissions ? { permissions: sharedPermissions } : null,
      }),
    [currentStoreId, features, sharedPermissions, currentShared?.storeBuilder],
  );
  // The eye opens the seller's own selected store; not shown on a shared one.
  const eyeHref = currentShared ? null : storeHref;

  // On a Store settings page the sidebar shows the settings pages; elsewhere the main list. "Back"
  // only swaps the list, so nothing unsaved on the page is lost. Followed again on every move into
  // or out of the settings, and each time the phone drawer opens (adjusted while rendering, not in an effect).
  const onSettings = isStoreSettingsPath(pathname, currentStoreId);
  const followPage: PanelState = { panel: onSettings ? "settings" : "main", animate: false };
  const [panel, setPanel] = useState(followPage);
  const [drawerPanel, setDrawerPanel] = useState(followPage);
  const [seenOnSettings, setSeenOnSettings] = useState(onSettings);
  if (onSettings !== seenOnSettings) {
    setSeenOnSettings(onSettings);
    setPanel(followPage);
  }
  const [seenMobileOpen, setSeenMobileOpen] = useState(isMobileOpen);
  if (isMobileOpen !== seenMobileOpen) {
    setSeenMobileOpen(isMobileOpen);
    if (isMobileOpen) setDrawerPanel(followPage);
  }
  // In a shared store the panel lists only the pages the role may open (F-09d).
  const settingsStaff = sharedPermissions ? { permissions: sharedPermissions } : null;
  const desktopNav: SettingsNav = {
    ...panel,
    phoneAlerts,
    staff: settingsStaff,
    setPanel: (next) => setPanel({ panel: next, animate: true }),
  };
  const drawerNav: SettingsNav = {
    ...drawerPanel,
    phoneAlerts,
    staff: settingsStaff,
    setPanel: (next) => setDrawerPanel({ panel: next, animate: true }),
    drawer: { close: closeMobile },
  };

  const content = {
    // In a shared store the seller's own counts and lock banner are not that store's (F-09d).
    ordersLocked: sharedPermissions ? false : ordersLocked,
    counts: sharedPermissions ? EMPTY_SIDEBAR_COUNTS : counts,
    account,
    entries,
    stores,
    shared,
    staffOnly,
    selectedStoreId: currentStoreId,
    maxStores,
    // Hidden at once in both the desktop sidebar and the phone drawer; the cookie keeps it gone 2 weeks.
    showUpgrade: showUpgrade && !upgradeHidden,
    onHideUpgrade: () => {
      hideUpgradeCard();
      setUpgradeHidden(true);
    },
  };

  return (
    <MinTopUpContext.Provider value={minTopUp}>
      {/* Desktop: fixed beside the page, and it collapses to icons. */}
      <aside
        aria-label={t("nav.mainMenu")}
        data-dark-frame
        className={cn(
          "fixed inset-y-0 start-0 z-40 hidden flex-col bg-(--s-frame) transition-[width] duration-300 ease-[cubic-bezier(.2,.7,.2,1)] min-[1021px]:flex",
          isCollapsed ? "w-[76px]" : "w-(--s-w-sidebar)",
        )}
      >
        <div
          className={cn(
            "flex h-(--s-h-topbar) shrink-0 items-center",
            isCollapsed ? "justify-center" : "justify-between px-[18px]",
          )}
        >
          {!isCollapsed && <SidebarLogo />}
          <div className="flex items-center gap-0.5">
            {/* No room beside the button in the 76px rail, so the eye shows only while expanded. */}
            {!isCollapsed && <VisitStoreEye href={eyeHref} siteLive={siteLive} />}
            <Tooltip>
              <TooltipTrigger asChild>
                <IconButton
                  onClick={toggleCollapse}
                  aria-label={
                    isCollapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")
                  }
                  aria-expanded={!isCollapsed}
                >
                  {isCollapsed ? (
                    <PanelRightOpen className="ltr:-scale-x-100" />
                  ) : (
                    <PanelRightClose className="ltr:-scale-x-100" />
                  )}
                </IconButton>
              </TooltipTrigger>
              <TooltipContent>
                {isCollapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
        {/* Desktop only: the copy button shows on hover, which touch screens don't have. */}
        <SupportToolsContext.Provider value={supportTools}>
          <SidebarContent {...content} isCollapsed={isCollapsed} settingsNav={desktopNav} />
        </SupportToolsContext.Provider>
      </aside>

      {/* Up to 1020px: a push drawer on the frame colour; the page slides aside as a rounded card
          (MainContentWrapper). Its slide, visibility and the swipe live in app/globals.css
          "Mobile drawer" and use-drawer-swipe.client.ts. This clear layer over the card closes it on a tap. */}
      <div
        aria-hidden="true"
        onClick={closeMobile}
        className={cn(
          "fixed inset-0 z-40 touch-pan-y min-[1021px]:hidden",
          !isMobileOpen && "pointer-events-none",
        )}
      />
      <aside
        ref={drawerRef}
        data-mobile-drawer
        data-dark-frame
        aria-label={t("nav.mainMenu")}
        className="fixed inset-y-0 start-0 z-50 flex w-(--drawer-w) touch-pan-y flex-col bg-(--s-frame) min-[1021px]:hidden"
      >
        <div className="flex h-[68px] shrink-0 items-center justify-between gap-2 px-[18px] max-[600px]:h-[60px]">
          <SidebarLogo />
          <div className="flex items-center gap-1.5">
            <VisitStoreEye href={eyeHref} siteLive={siteLive} className={HEADER_ROUND_BUTTON} />
            <IconButton onClick={closeMobile} aria-label={t("nav.closeMenu")} className={HEADER_ROUND_BUTTON}>
              <X />
            </IconButton>
          </div>
        </div>
        <SidebarContent {...content} isCollapsed={false} settingsNav={drawerNav} />
      </aside>
    </MinTopUpContext.Provider>
  );
};

/** The sidebar is dark in both themes, so the logo is always the light one. */
const SidebarLogo = () => (
  <Link
    href="/"
    className="flex shrink-0 items-center overflow-hidden"
    aria-label="Tallaby"
  >
    <Image
      src="/logo-word.png"
      alt="Tallaby"
      width={112}
      height={28}
      className="h-7 w-auto object-contain object-left brightness-0 invert rtl:object-right"
    />
  </Link>
);

interface SidebarContentProps {
  ordersLocked: boolean;
  counts: SidebarCounts;
  account: AccountNavData;
  entries: ResolvedEntry[];
  stores: SwitcherStore[];
  shared: SharedSwitcherStore[];
  staffOnly: boolean;
  selectedStoreId: string | null;
  maxStores: number;
  showUpgrade: boolean;
  onHideUpgrade: () => void;
  isCollapsed: boolean;
  settingsNav: SettingsNav;
}

const SidebarContent = ({
  ordersLocked,
  counts,
  account,
  entries,
  stores,
  shared,
  staffOnly,
  selectedStoreId,
  maxStores,
  showUpgrade,
  onHideUpgrade,
  isCollapsed,
  settingsNav,
}: SidebarContentProps) => {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const settingsRef = useRef<HTMLButtonElement & HTMLAnchorElement>(null);
  const { panel, animate, drawer } = settingsNav;
  // After the seller switches panels, focus moves to the new panel (the back row, or Store
  // settings again in the main list), which also announces the change to screen readers.
  useEffect(() => {
    if (!animate) return;
    if (panel === "settings") {
      navRef.current?.scrollTo({ top: 0 });
      backRef.current?.focus({ preventScroll: true });
    } else {
      settingsRef.current?.focus();
    }
  }, [panel, animate]);
  const t = useTranslations();
  const format = useFormatter();
  const supportTools = useSupportTools();
  const activeHref = findActiveHref(entries, pathname);
  const activeGroupKey =
    entries.find(
      (e): e is ResolvedGroup =>
        e.kind === "group" && isGroupActive(e, activeHref),
    )?.key ?? null;
  // Accordion: one group open at a time; the current page's group opens on navigation.
  const [openGroupKey, setOpenGroupKey] = useState<string | null>(
    activeGroupKey,
  );
  // Adjusted while rendering (not in an effect) when the current page moves to another group.
  const [seenActiveGroupKey, setSeenActiveGroupKey] = useState(activeGroupKey);
  if (activeGroupKey !== seenActiveGroupKey) {
    setSeenActiveGroupKey(activeGroupKey);
    if (activeGroupKey) setOpenGroupKey(activeGroupKey);
  }

  const renderTopLink = (link: ResolvedLink) => {
    const isActive = link.href === activeHref;
    const Icon = link.icon;
    const label = t(`nav.${link.key}`);
    const wallet = link.slot === "wallet";
    const daysLeft = wallet ? account.trialDaysLeft : 0;
    const daysLabel = daysLeft > 0 ? t("nav.trialDaysLeft", { days: daysLeft }) : null;
    // The icon-only sidebar shows the balance and days in the tooltip.
    const tipLabel = wallet
      ? [label, account.walletBalance, daysLabel].filter(Boolean).join(" · ")
      : label;
    // The phone drawer: Store settings opens its pages as a second panel instead of the hub.
    if (drawer && link.key === "settingsGroup") {
      return (
        <li key={link.href}>
          <button
            ref={settingsRef}
            type="button"
            onClick={() => settingsNav.setPanel("settings")}
            className={cn(NAV_ITEM, isActive && NAV_ITEM_ACTIVE)}
          >
            {Icon && <Icon className={cn(NAV_ICON, isActive && "text-current")} />}
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {/* Points forward: right in LTR, left in RTL. */}
            <ChevronRight
              aria-hidden
              className={cn("size-[15px] shrink-0 text-(--s-subtle) rtl:-scale-x-100", isActive && "text-current")}
            />
          </button>
        </li>
      );
    }
    // Not on the icon-only sidebar: there is no room beside the icon.
    const copyLink = supportTools && !isCollapsed && !link.disabled;
    const item = (
      <Link
        // Already on a settings page (after "Back"): the link changes nothing, so it reopens the panel.
        {...(link.key === "settingsGroup" ? { ref: settingsRef, onClick: () => isActive && settingsNav.setPanel("settings") } : {})}
        href={link.disabled ? "#" : link.href}
        {...(link.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        aria-disabled={link.disabled || undefined}
        aria-label={isCollapsed ? tipLabel : undefined}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          NAV_ITEM,
          isActive && NAV_ITEM_ACTIVE,
          link.disabled && "pointer-events-none opacity-60",
          isCollapsed && "relative justify-center px-0",
          copyLink && "pe-10",
        )}
      >
        {Icon && <Icon className={cn(NAV_ICON, isActive && "text-current")} />}
        {!isCollapsed &&
          (daysLabel ? (
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate">{label}</span>
              {/* A calm line while the seller is in the trial (owner, 2026-12-13, D3). */}
              <span className={cn("truncate text-[11px] font-normal", isActive ? "text-current opacity-80" : "text-(--s-subtle)")}>
                {daysLabel}
              </span>
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate">{label}</span>
          ))}
        {!isCollapsed && wallet && account.walletBalance && (
          <bdi
            className={cn(
              "shrink-0 font-montserrat text-[12px] font-bold tabular-nums",
              !isActive && (account.walletNegative ? "text-destructive" : "text-(--s-ink)"),
            )}
          >
            {account.walletBalance}
          </bdi>
        )}
        {link.newTab && <span className="sr-only"> ({t("nav.opensNewTab")})</span>}
        {ordersLocked && LOCKED_KEYS.includes(link.key) && <OrdersWarning />}
        {!isCollapsed && (link.disabled ? <SoonBadge /> : link.badge === "new" ? <NewBadge /> : null)}
        {isCollapsed && link.badge === "new" && (
          <span aria-hidden className="absolute end-2 top-2 size-2 rounded-full bg-accent" />
        )}
      </Link>
    );
    if (copyLink) {
      return (
        <li key={link.href} className="group/copy relative">
          {item}
          <CopyPageLinkButton
            href={link.href}
            trail={[label]}
            onActive={isActive}
            className="end-1.5"
          />
        </li>
      );
    }
    return (
      <li key={link.href}>
        {isCollapsed ? <CollapsedTip label={tipLabel}>{item}</CollapsedTip> : item}
      </li>
    );
  };

  const renderGroup = (group: ResolvedGroup) => {
    const active = isGroupActive(group, activeHref);
    const label = t(`nav.${group.key}`);
    // The group label carries its landing page's to-do number (Orders, amber).
    const groupCount = group.countKey ? counts[group.countKey] : 0;
    const strongCount = group.key === "ordersGroup";
    if (isCollapsed) {
      return (
        <li key={group.key}>
          <CollapsedTip label={label}>
            <Link
              href={group.href ?? "#"}
              aria-label={label}
              aria-current={
                group.href !== null && group.href === activeHref
                  ? "page"
                  : undefined
              }
              className={cn(
                NAV_ITEM,
                active && NAV_ITEM_ACTIVE,
                "relative justify-center px-0",
              )}
            >
              <group.icon className={cn(NAV_ICON, active && "text-current")} />
              {ordersLocked && LOCKED_GROUPS.includes(group.key) && (
                <OrdersWarning />
              )}
              {/* Only the amber (to-do) number fits on an icon. */}
              {strongCount && groupCount > 0 && (
                <StrongCount
                  value={format.number(groupCount)}
                  className="absolute end-[3px] top-[3px] h-[18px] min-w-[18px] px-1 text-[9.5px]"
                />
              )}
            </Link>
          </CollapsedTip>
        </li>
      );
    }
    return (
      <SidebarGroup
        key={group.key}
        group={group}
        label={label}
        active={active}
        activeHref={activeHref}
        counts={counts}
        groupCount={groupCount}
        strongCount={strongCount}
        ordersLocked={ordersLocked}
        open={openGroupKey === group.key}
        onOpenChange={(open) => setOpenGroupKey(open ? group.key : null)}
      />
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {stores.length > 0 || shared.length > 0 ? (
        <div className={cn("mb-1.5 shrink-0", isCollapsed ? "mx-3" : "mx-3.5")}>
          <StoreSwitcher
            stores={stores}
            shared={shared}
            ownAccount={!staffOnly}
            selectedId={selectedStoreId}
            maxStores={maxStores}
            isCollapsed={isCollapsed}
          />
        </div>
      ) : (
        <div className={cn("mb-1.5 shrink-0", isCollapsed ? "mx-3" : "mx-3.5")}>
          <ProfileMenu isCollapsed={isCollapsed} />
        </div>
      )}

      {/* Navigation */}
      <nav
        ref={navRef}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {panel === "settings" && selectedStoreId ? (
          // Slides in from the end; no motion with reduced motion (motion-safe).
          <div
            key="settings"
            className={cn(
              animate &&
                "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 motion-safe:ltr:slide-in-from-right-6 motion-safe:rtl:slide-in-from-left-6",
            )}
          >
            <SettingsPanel
              storeId={selectedStoreId}
              phoneAlerts={settingsNav.phoneAlerts}
              staff={settingsNav.staff}
              isCollapsed={isCollapsed}
              onBack={() => settingsNav.setPanel("main")}
              onNavigate={drawer?.close}
              backRef={backRef}
            />
          </div>
        ) : (
          <ul
            key="main"
            className={cn(
              "flex flex-col gap-px",
              animate &&
                "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200 motion-safe:ltr:slide-in-from-left-6 motion-safe:rtl:slide-in-from-right-6",
            )}
          >
            {entries.map((entry, i) =>
              entry.kind === "divider" ? (
                isCollapsed || !entry.label ? (
                  <li
                    key={`divider-${i}`}
                    role="separator"
                    className="mx-1.5 my-2 h-px bg-(--s-line-soft)"
                  />
                ) : (
                  <li
                    key={`section-${entry.label}`}
                    className="px-3 pb-1.5 pt-3.5 text-[11.5px] font-bold text-(--s-faint)"
                  >
                    {t(`nav.${entry.label}`)}
                  </li>
                )
              ) : entry.kind === "group" ? (
                renderGroup(entry)
              ) : (
                renderTopLink(entry)
              ),
            )}
          </ul>
        )}
      </nav>

      {/* "Upgrade to Basic" for a seller on Free (owner, 2026-12-14). Language, theme, install app and
          log out moved to the store menu at the top; no WhatsApp support button here (Help and search
          still link to it). */}
      {showUpgrade && (
        <div className={cn("shrink-0", isCollapsed ? "p-3" : "px-3.5 pb-3.5 pt-2")}>
          <UpgradeCard isCollapsed={isCollapsed} onHide={onHideUpgrade} />
        </div>
      )}
    </div>
  );
};

/** The brand teal, deepening toward the bottom; the sidebar is dark in both themes. */
const PRO_GRADIENT =
  "[background:linear-gradient(145deg,#2a8ea3_0%,#145163_45%,#0b2f39_100%)]";
const PRO_FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-(--s-frame)";

/**
 * "Upgrade to Basic" at the bottom of the sidebar for a seller on Free (owner,
 * 2026-12-14). Its X hides it for 2 weeks; the collapsed tile has no room for one.
 */
function UpgradeCard({ isCollapsed, onHide }: { isCollapsed: boolean; onHide: () => void }) {
  const t = useTranslations("nav");

  if (isCollapsed) {
    return (
      <CollapsedTip label={t("upgradeTitle")}>
        <Link
          href="/settings/plan"
          aria-label={t("upgradeTitle")}
          className={cn(
            "mx-auto grid size-11 place-items-center rounded-[13px] text-white ring-1 ring-white/15 transition-shadow duration-200 hover:shadow-[0_8px_24px_-6px_rgb(42_142_163/0.7)]",
            PRO_GRADIENT,
            PRO_FOCUS,
          )}
        >
          <Gem aria-hidden className="size-[18px]" />
        </Link>
      </CollapsedTip>
    );
  }

  return (
    <div className="relative">
      <Link
        href="/settings/plan"
        className={cn(
          "group relative block overflow-hidden rounded-[18px] p-3.5 text-white no-underline ring-1 ring-white/12 transition-shadow duration-200 hover:shadow-[0_12px_32px_-10px_rgb(42_142_163/0.75)]",
          PRO_GRADIENT,
          PRO_FOCUS,
        )}
      >
        {/* A soft light in the top corner and a faint sheen along the top edge. */}
        <span
          aria-hidden
          className="pointer-events-none absolute -end-12 -top-14 size-40 rounded-full bg-[radial-gradient(circle,rgb(134_230_214/0.42),transparent_66%)]"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-linear-to-r from-transparent via-white/45 to-transparent"
        />
        {/* pe-7 keeps the title clear of the X. */}
        <span className="relative flex items-center gap-2.5 pe-7">
          <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-white/14 ring-1 ring-white/25">
            <Gem aria-hidden className="size-4" />
          </span>
          <span className="text-[14px] font-bold leading-tight">{t("upgradeTitle")}</span>
        </span>
        <span className="relative mt-2.5 block text-[12px] leading-relaxed text-white/78">
          {t("upgradeLine")}
        </span>
        <span className="relative mt-3 flex h-(--s-h-sm) items-center justify-center rounded-full bg-white text-[12.5px] font-bold text-(--tallaby-teal-900) shadow-[0_2px_8px_rgb(0_0_0/0.18)] transition-transform duration-200 motion-safe:group-hover:-translate-y-px">
          {t("upgradeCta")}
        </span>
      </Link>
      {/* Beside the link, not inside it (no button in a link); it sits over the card's top corner. */}
      <button
        type="button"
        onClick={onHide}
        aria-label={t("upgradeHide")}
        title={t("upgradeHide")}
        className={cn(
          "absolute end-2 top-2 grid size-7 cursor-pointer place-items-center rounded-full text-white/70 transition-colors duration-150 hover:bg-white/15 hover:text-white",
          PRO_FOCUS,
        )}
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/**
 * "Visit store" as a plain eye beside the collapse button (owner, 2026-11-27;
 * it was a header pill): green while the site is open to visitors, red while
 * it is offline. Opens the store in a new tab.
 */
function VisitStoreEye({
  href,
  siteLive,
  className,
}: {
  href: string | null;
  siteLive: boolean;
  className?: string;
}) {
  const t = useTranslations("header");
  if (!href) return null;
  const label = `${t("visitStore")} · ${t(siteLive ? "siteLive" : "siteOffline")}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className={cn(
            "grid size-9 place-items-center rounded-[11px] transition-colors duration-150 hover:bg-(--s-hover)",
            siteLive ? "text-[#16a34a]" : "text-[#dc2626]",
            className,
          )}
        >
          <Eye aria-hidden className="size-[18px]" />
        </a>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Where a seller who isn't activated sees the warning (ROADMAP.md F-68). Only
 * Orders: Financial and Reports are locked too, but carry no ⚠️ (owner, 2026-11-07).
 */
/** By link key: the Orders landing page is store-scoped (F-145d), so its href holds the store id. */
const LOCKED_KEYS: string[] = ["allOrders"];
const LOCKED_GROUPS = ["ordersGroup"];

function OrdersWarning() {
  const t = useTranslations("orderLock");
  const amount = useContext(MinTopUpContext);
  const label = t("sidebar", { min: amount ?? "" });
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="shrink-0 text-sm leading-none"
    >
      ⚠️
    </span>
  );
}

/** Amber number that needs acting on (`.cnt`). */
function StrongCount({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  return (
    <b
      className={cn(
        "grid h-5 min-w-[22px] shrink-0 place-items-center rounded-full bg-accent px-1.5 font-montserrat text-[10.5px] font-bold text-(--tallaby-teal-900) tabular-nums",
        className,
      )}
    >
      {value}
    </b>
  );
}

/** A sub-link's number. Orders are amber like the design; the others (deliveries, new form entries) stay grey. */
function CountBadge({ count, strong }: { count: number; strong: boolean }) {
  const format = useFormatter();
  if (count <= 0) return null;
  if (strong) return <StrongCount value={format.number(count)} />;
  return (
    <span className="grid h-5 min-w-[22px] shrink-0 place-items-center rounded-full bg-(--s-fill) px-1.5 font-montserrat text-[10.5px] font-semibold text-(--s-muted) tabular-nums">
      {format.number(count)}
    </span>
  );
}

/** "New" beside a page that just shipped (`badge: "new"` in sidebar.config.ts). */
function NewBadge() {
  const t = useTranslations("nav");
  return (
    <span className="shrink-0 rounded-full bg-accent px-2 py-px text-[10px] font-bold text-(--tallaby-teal-900)">
      {t("badgeNew")}
    </span>
  );
}

function SoonBadge() {
  const t = useTranslations("nav");
  return (
    <span className="shrink-0 rounded-full border border-(--s-field) px-2 text-[10px] text-(--s-subtle)">
      {t("soon")}
    </span>
  );
}

/** A collapsible sidebar section; the parent keeps only one open at a time. */
function SidebarGroup({
  group,
  label,
  active,
  activeHref,
  counts,
  groupCount,
  strongCount,
  ordersLocked,
  open,
  onOpenChange,
}: {
  group: ResolvedGroup;
  label: string;
  active: boolean;
  activeHref: string | null;
  counts: SidebarCounts;
  groupCount: number;
  strongCount: boolean;
  ordersLocked: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("nav");
  const format = useFormatter();
  const subId = useId();
  const supportTools = useSupportTools();

  return (
    <li>
      {/* The label only opens or closes the group; its pages, landing page first, are the items (owner, 2026-11-27). */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={subId}
        onClick={() => onOpenChange(!open)}
        className={cn(
          NAV_ITEM,
          "relative pe-10",
          active && "font-bold text-(--s-ink)",
        )}
      >
        <group.icon className={cn(NAV_ICON, active && "text-(--s-primary)")} />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {ordersLocked && LOCKED_GROUPS.includes(group.key) && <OrdersWarning />}
        {groupCount > 0 &&
          (strongCount ? (
            <StrongCount value={format.number(groupCount)} />
          ) : (
            <CountBadge count={groupCount} strong={false} />
          ))}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-1 end-1 grid w-8 place-items-center text-(--s-subtle)"
        >
          <ChevronDown
            className={cn(
              "size-[15px] shrink-0 transition-transform duration-[250ms]",
              open && "rotate-180",
            )}
          />
        </span>
      </button>
      {/* Always rendered so it can slide open and shut (grid rows 0fr ↔ 1fr, no JS measuring); `inert` keeps a closed list out of focus and screen readers. */}
      <div
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-[250ms] ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <ul
            id={subId}
            className="relative mb-1 mt-px flex flex-col gap-px ps-8 before:absolute before:inset-y-1 before:start-[20.5px] before:w-[1.5px] before:rounded-sm before:bg-(--s-field)"
          >
            {group.items.map((item) => {
              const isActive = item.href === activeHref;
              const copyLink = supportTools && !item.disabled;
              return (
                <li
                  key={item.href}
                  className={copyLink ? "group/copy relative" : undefined}
                >
                  <Link
                    href={item.disabled ? "#" : item.href}
                    aria-disabled={item.disabled || undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "relative flex min-h-(--s-h-nav-sub) items-center justify-between gap-2 rounded-[9px] px-2.5 py-[5px] text-(length:--s-fs-lead) text-(--s-body) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink) max-[1020px]:min-h-10",
                      isActive &&
                        "bg-(--s-hover) font-bold text-(--s-ink) before:absolute before:inset-y-[7px] before:-start-[12.25px] before:w-[3px] before:rounded-[3px] before:bg-(--s-primary)",
                      item.disabled && "pointer-events-none opacity-60",
                      copyLink && "pe-9",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {t(item.key)}
                    </span>
                    {ordersLocked && LOCKED_KEYS.includes(item.key) && (
                      <OrdersWarning />
                    )}
                    {item.disabled ? (
                      <SoonBadge />
                    ) : (
                      <CountBadge
                        count={item.countKey ? counts[item.countKey] : 0}
                        strong={item.key === "allOrders"}
                      />
                    )}
                  </Link>
                  {copyLink && (
                    <CopyPageLinkButton
                      href={item.href}
                      trail={[label, t(item.key)]}
                      className="end-1"
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </li>
  );
}
