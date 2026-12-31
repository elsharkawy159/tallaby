import { loadOrderLock, loadSeller, requireSeller } from "@/lib/auth/require-seller.server";
import { cookies } from "next/headers";
import { UPGRADE_CARD_COOKIE } from "./sidebar-offer.lib";
import { loadSidebarOffer } from "./sidebar-offer.server";
import { getSessionUser } from "@/lib/auth/session.server";
import { isSupportAccount } from "@/lib/auth/support-accounts.lib";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { getSelectedStoreLink } from "@/lib/stores/store-link.server";
import { getLocale } from "next-intl/server";
import { TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { formatPiastres } from "@/lib/i18n/format";
import { Sidebar } from "./Sidebar";
import { storeBuilderEnabled } from "./sidebar.config";
import { getSidebarCounts } from "./sidebar.server";
import { storeHasTallabyPayOn } from "./sidebar-tallaby-pay.server";
import { storeShipsItself } from "./self-delivery.server";
import { loadAccountNav } from "./account-nav.server";
import { getVapidPublicKey } from "@/lib/push/push-alerts.server";
import { getSelectedSharedStore, getSharedStores, type SharedStore } from "@/lib/staff/memberships.server";
import { readRenderSwitch } from "@/lib/stores/platform-switches.server";
import { planBadgeFor } from "./plan-lock.lib";
import { EMPTY_ACCOUNT_NAV } from "./account-nav.lib";
import { EMPTY_SIDEBAR_COUNTS } from "./sidebar.types";

export async function SidebarData() {
  // requireSeller and getSellerStores are memoized per request (the layout already gated access).
  // getSessionUser is memoized too (requireSeller already read it), so the email costs no extra call.
  // The lock and the Tallaby Pay read start as soon as their inputs resolve, alongside the rest.
  const sellerRead = requireSeller();
  const storesRead = getSellerStores();
  const [[seller, counts, { stores, selected }, user, lock, tallabyPayEarnings, storeLink, selfDelivery, talent, account, offer], shared, selectedShared] = await Promise.all([Promise.all([
    sellerRead,
    getSidebarCounts(),
    storesRead,
    getSessionUser(),
    sellerRead.then((s) => loadOrderLock(s.sellerId)),
    // Earnings shows only for a store with Tallaby Pay on as a payment method (owner, 2026-11-27; the page
    // stays open by URL). Never cached (rule 8); a failed read just hides the link.
    Promise.all([sellerRead, storesRead]).then(([s, { selected: store }]) =>
      store ? storeHasTallabyPayOn(s.sellerId, store.id).catch(() => false) : false,
    ),
    // The eye beside the collapse button (owner, 2026-11-27); per-request memo, the header read it too.
    getSelectedStoreLink().catch(() => null),
    // Riders shows only while the selected store ships its orders itself (storeShipsItself).
    Promise.all([sellerRead, storesRead]).then(([s, { selected: store }]) => storeShipsItself(s.sellerId, store?.id ?? null)),
    // Freelancers shows once the owner opens it (F-189); a failed read just hides the link.
    readRenderSwitch("talent_open").catch(() => false),
    // The account block's Wallet: balance and the trial's days left (per-request memo; the More sheet reads it too).
    sellerRead.then((s) => loadAccountNav(s.sellerId)),
    // The card at the bottom: a first top-up or the paid plans. The cookie: the seller hid the plans card for 2 weeks.
    Promise.all([sellerRead, cookies()]).then(([s, jar]) => loadSidebarOffer(s, jar.get(UPGRADE_CARD_COOKIE)?.value === "1")),
  ]),
    // Stores shared with the user (F-09c); per-request memos, never cached across requests.
    getSharedStores(),
    getSelectedSharedStore(),
  ]);
  const ordersLocked = lock.ordersLocked;
  // Per-request memo: requireSeller already read this row.
  const reportsLocked = planBadgeFor(await loadSeller(seller.sellerId), "advancedReports") !== null;
  // "EGP 300", like the orders-lock banner.
  const minTopUp = ordersLocked
    ? formatPiastres(TOP_UP_MIN_PIASTRES, await getLocale())
    : null;

  return (
    <Sidebar
      ordersLocked={ordersLocked}
      minTopUp={minTopUp}
      counts={counts}
      account={account}
      storeIds={stores.map((store) => store.id)}
      shared={shared.map(sharedSwitcherStore)}
      // A shared store chosen in the account menu stays chosen; `selected` is always one of the seller's own.
      selectedStoreId={selectedShared?.id ?? selected?.id ?? null}
      storeHref={storeLink?.href ?? null}
      // A seller whose trial days ended without a top-up has every store offline (owner, 2026-11-17).
      siteLive={selected?.siteStatus === "published" && !lock.storeOffline}
      // Only the boolean reaches the client, never the account list.
      supportTools={isSupportAccount(user?.email)}
      // The drawer's Store settings panel lists Phone alerts only while push is set up, like the settings menu.
      phoneAlerts={getVapidPublicKey() !== null}
      offer={offer}
      features={{ storeBuilder: storeBuilderEnabled(seller.sellerId), tallabyPayEarnings, selfDelivery, talent }}
      reportsLocked={reportsLocked}
    />
  );
}

/** Only what the sidebar needs of a shared store: never the owner's ids. */
function sharedSwitcherStore({ id, name, subdomain, status, role, permissions, storeBuilder, reportsLocked }: SharedStore) {
  return { id, name, subdomain, status, role, permissions, storeBuilder, reportsLocked };
}

/**
 * The sidebar of a user with no seller account who has stores shared with them
 * (F-09c): only the shared store's own pages (the header's account menu lists
 * those stores). No wallet, plan, counts or upgrade: none of it is theirs.
 */
export async function StaffSidebarData() {
  const [shared, selectedShared] = await Promise.all([getSharedStores(), getSelectedSharedStore()]);
  const current = selectedShared ?? shared.find((store) => store.status !== "archived") ?? shared[0] ?? null;
  return (
    <Sidebar
      ordersLocked={false}
      minTopUp={null}
      counts={EMPTY_SIDEBAR_COUNTS}
      account={EMPTY_ACCOUNT_NAV}
      storeIds={[]}
      shared={shared.map(sharedSwitcherStore)}
      selectedStoreId={current?.id ?? null}
      storeHref={null}
      siteLive={false}
      features={{}}
    />
  );
}
