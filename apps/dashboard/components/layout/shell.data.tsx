import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { SidebarData, StaffSidebarData } from "@/components/dashboard/sidebar.data";
import { AccountMoneyProvider } from "@/components/account-money.client";
import { ClarityIdentify } from "@/components/clarity.client";
import { SiteDataProvider } from "@/providers/site-data";
import { StoreLiveCelebration } from "@/app/[locale]/(main)/_components/store-live-celebration.client";
import { getStoreWalletBalance } from "@/app/[locale]/(main)/wallet/store-wallet.server";
import { enabledClarityProjectId } from "@/lib/analytics/clarity.lib";
import { AFTER_SIGNUP_HEADER, afterSignupPath, withQuery } from "@/lib/auth/after-signup.lib";
import { loadOrderLock, loadSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { readRenderSwitch } from "@/lib/stores/platform-switches.server";
import { getVapidPublicKey } from "@/lib/push/push-alerts.server";
import { storeShipsItself } from "@/components/dashboard/self-delivery.server";
import { storeHasTallabyPayOn } from "@/components/dashboard/sidebar-tallaby-pay.server";
import { planBadgeFor } from "@/components/dashboard/plan-lock.lib";
import { loadAccountNav } from "@/components/dashboard/account-nav.server";
import { storeBuilderEnabled } from "@/components/dashboard/sidebar.config";
import { resolvePlanId } from "@workspace/lib/plans";
import { ONLINE_BEAT_MS } from "@workspace/redis";
import { loadAccountMenu } from "./account-menu.server";
import { BottomNav } from "./bottom-nav.client";
import { DashboardHeader } from "./dashboard-header.client";
import { PushEnablePrompt } from "./push-enable-prompt.client";
import { OnlineBeat } from "./online-beat.client";
import { LastPageTracker } from "./last-page-tracker.client";
import { HeardAboutUsDialog } from "./heard-about-us-dialog.client";
import { needsHeardAboutUs } from "./heard-about-us.data";
import { NegativeWalletDialog } from "./negative-wallet-dialog.client";
import { StoreOfflineDialog } from "./store-offline-dialog.client";
import { SellerAccessBlocked } from "./seller-access-blocked";
import { AiPointsDialog } from "./ai-points-dialog.client";
import { WelcomeGiftDialog } from "./welcome-gift-dialog.client";
import { loadWelcomeGiftWatch } from "./welcome-gift.data";
import { loadShellAccess, loadShellStaffOnly, shellAccountMoney, shellSiteData } from "./shell.server";

/*
 * The (main) layout's streamed holes (docs/plans/dashboard-performance.md B2).
 * The layout renders each one in its own <Suspense>, so the frame around them
 * is a static shell with no seller data. Every hole checks access first and
 * renders nothing for a user who may not use the dashboard: SellerGate covers
 * the frame for them. Page loaders still enforce access themselves
 * (lib/auth/require-seller.server.ts).
 */

/**
 * Signed in but not a seller yet (e.g. a customer account): finish signup,
 * unless stores are shared with them (F-09c): then the dashboard opens with
 * only those stores. Pending, suspended or no seller: a full-screen notice
 * over the frame.
 */
export async function SellerGate() {
  const { user, access } = await loadShellAccess();
  if (user && !access.allowed && access.reason === "no_seller") {
    if (await loadShellStaffOnly()) return null;
    const next = afterSignupPath((await headers()).get(AFTER_SIGNUP_HEADER)) ?? undefined;
    redirect({ href: withQuery("/signup", { next }), locale: await getLocale() });
  }
  if (access.allowed) return null;
  return (
    // Covers the sidebar (z-40/50), header (z-30) and pop-ups (z-50) behind it.
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-background">
      <SellerAccessBlocked access={access} />
    </div>
  );
}

/** Restricted sellers keep the dashboard (e.g. to ship open orders) and see this under the header. */
export async function RestrictedBanner() {
  const { access } = await loadShellAccess();
  if (!access.allowed || access.status !== "restricted") return null;
  const t = await getTranslations();
  return (
    <div className="border-b border-(--s-line) bg-accent-soft px-7 py-3 text-sm text-accent-ink max-[1020px]:px-4">
      <strong>{t("sellerStatus.restricted.title")}.</strong>{" "}
      {t("sellerStatus.restricted.message")}
    </div>
  );
}

/**
 * SidebarData calls requireSeller, which throws for a blocked seller: only an
 * allowed one gets it. A user with only shared stores gets their store menu (F-09c).
 */
export async function GatedSidebar() {
  const { access } = await loadShellAccess();
  if (!access.allowed) return (await loadShellStaffOnly()) ? <StaffSidebarData /> : null;
  return <SidebarData />;
}

/** The top bar's data: the account menu, the palette's features, the bell's user id. The live/offline eye is in the sidebar (sidebar.data.tsx). */
export async function HeaderData() {
  const { user, access } = await loadShellAccess();
  if (!user) return null;
  if (!access.allowed) {
    // Only shared stores (F-09c): the menu button and the account menu, nothing of a seller account (search, bell, push).
    if (!(await loadShellStaffOnly())) return null;
    return (
      <>
        <DashboardHeader
          staffOnly
          accountMenu={await loadAccountMenu(user, { staffOnly: true })}
          storeId={null}
          userId={null}
          pushPublicKey={null}
          paletteFeatures={{ selfDelivery: false, tallabyPayEarnings: false, storeBuilder: false, talent: false, phoneAlerts: false }}
        />
        <OnlineBeat everyMs={ONLINE_BEAT_MS} />
      </>
    );
  }
  const storesRead = getSellerStores();
  const [accountMenu, { selected }, selfDelivery, tallabyPayEarnings, talent] = await Promise.all([
    loadAccountMenu(user, { staffOnly: false }),
    storesRead,
    // The palette lists "Your own riders" only when the sidebar does (memoized: the sidebar reads it too).
    Promise.all([loadSeller(user.id), storesRead]).then(
      ([seller, { selected: store }]) => (seller ? storeShipsItself(seller.id, store?.id ?? null) : false),
      () => false,
    ),
    // Tallaby Pay earnings, listed only when the sidebar lists it (memoized: the sidebar reads it too).
    storesRead.then(
      ({ selected: store }) => (store ? storeHasTallabyPayOn(user.id, store.id).catch(() => false) : false),
      () => false,
    ),
    // Freelancers, listed only when the sidebar lists it (memoized: the sidebar reads it too).
    readRenderSwitch("talent_open").catch(() => false),
  ]);
  // The public VAPID key (safe for the browser), or null while phone alerts are off.
  const pushPublicKey = getVapidPublicKey();
  return (
    <>
      <DashboardHeader
        accountMenu={accountMenu}
        storeId={selected?.id ?? null}
        userId={user.id}
        pushPublicKey={pushPublicKey}
        paletteFeatures={{
          selfDelivery,
          tallabyPayEarnings,
          talent,
          storeBuilder: storeBuilderEnabled(user.id),
          // Phone alerts is in the settings menu only while push is set up; the palette follows it.
          phoneAlerts: pushPublicKey !== null,
        }}
      />
      {/* Once per signed-in load: the enable banner, or a silent re-save of this device. */}
      <PushEnablePrompt publicKey={pushPublicKey} />
      {/* The page a finished top-up goes back to (F-145g). */}
      <LastPageTracker />
      <OnlineBeat everyMs={ONLINE_BEAT_MS} />
    </>
  );
}

/**
 * Phones and tablets: Home, Orders, Products, Search, More (owner, 2026-11-18;
 * F-145 2026-12-13). While Tallaby Mate is on (the same check as MateData), Mate
 * takes Search's place (owner, 2026-12-09) and the header's search icon opens
 * the palette instead. More's Wallet reads the same per-request memo as the
 * sidebar. Tallaby Pay earnings stay in the drawer only (its read isn't shared).
 */
export async function BottomNavData() {
  const { user, access } = await loadShellAccess();
  if (!user || !access.allowed) return null;
  const [{ stores, selected }, mateEnabled, account, seller] = await Promise.all([
    getSellerStores(),
    readRenderSwitch("mate_enabled").catch(() => false),
    // sellers.id = users.id (CLAUDE.md rule 5): the session user is the seller.
    loadAccountNav(user.id),
    loadSeller(user.id),
  ]);
  return (
    <BottomNav
      storeId={selected?.id ?? null}
      storeIds={stores.map((s) => s.id)}
      mateEnabled={mateEnabled}
      features={{ storeBuilder: storeBuilderEnabled(user.id) }}
      reportsLocked={planBadgeFor(seller, "advancedReports") !== null}
      account={account}
    />
  );
}

/**
 * "Where did you hear about us" is paused (owner, 2026-11-28): no seller is asked
 * and its read is skipped. Answers already saved stay. Turn it back on here.
 */
const HEARD_ABOUT_US_ON = false;

/** The shell's pop-ups and the Clarity session tag. One pop-up at a time: stores offline for no top-up first (the same top-up clears a negative wallet), then a negative wallet, the welcome gift and the rest. */
export async function ShellDialogs() {
  const { user, access } = await loadShellAccess();
  if (!user || !access.allowed) return null;
  // Per-request memos shared with the access check (the seller row) and the sidebar (the lock).
  const [wallet, askHeardAboutUs, welcomeGift, seller, orderLock] = await Promise.all([
    getStoreWalletBalance(user.id),
    HEARD_ABOUT_US_ON ? needsHeardAboutUs(user.id) : false,
    loadWelcomeGiftWatch(user.id),
    loadSeller(user.id),
    loadOrderLock(user.id),
  ]);
  const walletBalance = wallet?.balance ?? null;
  const walletNegative = walletBalance != null && walletBalance < 0;
  // Clarity session tag: internal seller id + plan only.
  const clarityPlan = enabledClarityProjectId() ? resolvePlanId(seller?.plan) : null;
  return (
    <>
      {orderLock.storeOffline ? (
        welcomeGift.state !== "unseen" && <StoreOfflineDialog />
      ) : (
        <NegativeWalletDialog balance={walletBalance} currency={wallet?.currency ?? "EGP"} />
      )}
      <HeardAboutUsDialog
        show={
          askHeardAboutUs &&
          !walletNegative &&
          welcomeGift.state !== "unseen"
        }
      />
      <WelcomeGiftDialog initial={welcomeGift} />
      <AiPointsDialog />
      <StoreLiveCelebration />
      {clarityPlan && <ClarityIdentify sellerId={user.id} plan={clarityPlan} />}
    </>
  );
}

/**
 * Seller profile + store link and the EGP rate for the whole frame. Not async:
 * it hands the providers promises without awaiting them, so the frame and the
 * page render at once; consumers `use()` them under their own Suspense
 * boundary (a shell hole, or the page's loading.tsx).
 */
export function ShellProviders({ children }: { children: React.ReactNode }) {
  return (
    <SiteDataProvider promise={shellSiteData()}>
      {children}
    </SiteDataProvider>
  );
}

/** The account currency for the page content (product prices, coupons, offers). Same promise pattern as ShellProviders. */
export function AccountMoneyShell({ children }: { children: React.ReactNode }) {
  return <AccountMoneyProvider value={shellAccountMoney()}>{children}</AccountMoneyProvider>;
}
