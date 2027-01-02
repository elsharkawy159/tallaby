/**
 * Pure helpers for the admin and seller header bells (0098). Rows hold a
 * `type` and `data`; each app renders the text, and these helpers decide where
 * a notification leads and validate what a client sends back.
 */
import { appPaths, getApp } from "@workspace/apps";
import { themeRequestsPath } from "../theme-requests/theme-requests.lib";

export const ADMIN_NOTIFICATION_TYPES = [
  "seller_created",
  "store_created",
  "store_published",
  "top_up_requested",
  // A seller suggested an idea on the public roadmap (0115)
  "feature_request_created",
  // Seller actions (0116)
  "product_created",
  "first_order_received",
  "integration_connected",
  "store_unpublished",
  "store_deleted",
  // A referrer asked for an affiliate withdrawal (0117, F-37)
  "referral_payout_requested",
  // A partner sent an ID to check (0242, F-202a; written by a trigger): `data` = { partnerId, partnerName }
  "partner_identity_submitted",
  // A freelancer sent an ID for the badge (0268, F-217; written by a trigger): `data` = { freelancerId }
  "talent_identity_submitted",
  // A seller asked for an app that isn't open yet (0143, F-62)
  "app_requested",
  // A seller asked for a theme from Website › Templates (0156, F-77)
  "theme_requested",
  // A top-up paid online (Kashier) succeeded (0173, F-96): `data` = { amount, currency, creditAmount, creditCurrency, method, sellerName }
  "top_up_paid",
  // A seller signed up through a referral link (0173, F-96): `data` = { sellerName, referrerId, referrerName }
  "referral_signup",
  // Tallaby Pay (0176, F-100g). `data` = { amount, currency, storeName, sellerName, payoutId } for a withdrawal request;
  // { sellerName, legalName } for an identity sent for review; { source: seller | paid_after_cancel | paid_twice,
  // amount, orderNumber, storeName } for a refund to make in Tallaby's EasyKash account.
  "tallaby_pay_payout_requested",
  "tallaby_pay_kyc_submitted",
  "tallaby_pay_refund_requested",
  // A seller asked to delete their account in Settings › Delete account (0207): `data` = { sellerName, email, purgeAfter, storeCount }
  "account_deletion_requested",
  // Freelancers (0223, F-182; written by triggers): a service waits for review (`data` = { serviceId, freelancerId, freelancerName, title, edit }) or a seller reported a freelancer (`data` = { freelancerName, sellerName })
  "freelancer_service_submitted",
  "freelancer_reported",
  // Tallaby Talent (0229, F-189d; written by triggers): someone asked us to look at a refused job or proposal, or
  // too many refused texts paused their sending (`data` = { name, about: job | proposal })
  "talent_review_requested",
  "talent_sending_paused",
  // Someone reported a Talent conversation (0230, F-189e; written by a trigger): `data` = { name }, the reporter's
  "talent_chat_reported",
  // A freelancer reported a review of their work (0231, F-189f; written by a trigger): `data` = { name }, the freelancer's
  "talent_review_reported",
  // Buy a domain (0222, F-133): an order stuck over an hour (`data` = { orderId, domain, status }), our name.com credit
  // below the floor (`data` = { balanceCents }), or a registry notice from a name.com webhook (`data` = { eventName, domain })
  "domain_order_stuck",
  "registrar_credit_low",
  "registrar_notice",
  // Everything that happens (0267, F-215; topics and products in admin-activity.lib): every real order (`data` =
  // { orderId, orderNumber, amount, currency, storeName, sellerName }), a new partner ({ partnerId }) and a sign-in to
  // one of our products ({ product, userId }). People's names are read when the row is shown, never stored.
  "order_created",
  "partner_joined",
  "product_sign_in",
] as const;
export type AdminNotificationType = (typeof ADMIN_NOTIFICATION_TYPES)[number];

export const SELLER_NOTIFICATION_TYPES = [
  "order_created",
  "top_up_approved",
  "top_up_rejected",
  "question_received",
  "review_received",
  // Bosta (0106, BS-08/BS-12)
  "carrier_shipment_failed",
  "carrier_needs_attention",
  // Affiliate program (0117, F-37)
  "referral_commission_earned",
  "referral_payout_paid",
  "referral_payout_rejected",
  // Welcome gift (0119)
  "welcome_gift_granted",
  "welcome_gift_expiring",
  "welcome_gift_expired",
  // Stock crossed down to the product's low-stock threshold (0125, F-10)
  "low_stock",
  // A message from the Tallaby team, sent from Admin › Sellers (0131, F-06f)
  "admin_message",
  // Pro renewal from the store wallet (0137, F-55d)
  "plan_renewed",
  "plan_renewal_failed",
  "plan_ended",
  // A paid store app's renewal from the store wallet (0139, F-47)
  "app_renewed",
  "app_renewal_failed",
  "app_ended",
  // Admin changed a theme request's status (0156, F-77): `data` = { requestId, status, storeId? }
  "theme_request_updated",
  // The first real order of a seller who isn't activated (0159, F-84): `data` = { orderId, orderNumber }
  "first_order_top_up",
  // COD deposit (0166, F-21): the customer sent a transfer / the seller's gateway paid it. `data` = { orderId, orderNumber }
  "deposit_reported",
  "deposit_paid",
  // The customer pressed Confirm or Cancel in the WhatsApp order message (0180, F-109). `data` = { orderId, orderNumber }
  "whatsapp_order_confirmed",
  "whatsapp_order_cancelled",
  // 24 hours after the first store, a seller who isn't activated is asked to top up (0172). `data` = {}
  "top_up_reminder",
  // Tallaby Pay earnings (0176, F-100g). Sales: `data` = { saleId, orderId, orderNumber, amount (net), currency, storeId };
  // withdrawals: { payoutId, amount, currency, storeId }; identity: { storeId? }.
  "tallaby_pay_sale_credited",
  "tallaby_pay_earnings_available",
  "tallaby_pay_refunded",
  "tallaby_pay_refund_declined",
  "tallaby_pay_payout_paid",
  "tallaby_pay_payout_rejected",
  "tallaby_pay_kyc_verified",
  "tallaby_pay_kyc_rejected",
  // Buy a domain (0222, F-133). `data` = { orderId?, domain, storeId, amount?, expiresAt?, reason? }
  "domain_live",
  "domain_failed_refunded",
  "domain_verify_email",
  "domain_renewal_due",
  "domain_renewed",
  "domain_renewal_failed",
  "domain_expired",
  // Supplier apps (0239, F-99): the supplier's lowest price went over the seller's (`data` = { productId, storeId, name, amount, currency }),
  // or the supplier refused the saved sign-in (`data` = { provider })
  "supplier_price_low",
  "supplier_disconnected",
] as const;
export type SellerNotificationType = (typeof SELLER_NOTIFICATION_TYPES)[number];

export type NotificationItem<T extends string = string> = {
  id: string;
  type: T;
  data: Record<string, unknown>;
  sellerId: string | null;
  storeId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationFeed<T extends string = string> = {
  items: NotificationItem<T>[];
  unreadCount: number;
};

export const NOTIFICATION_PAGE_SIZE = 20;
/** The most ids one "mark read" call may name. */
export const MAX_NOTIFICATION_IDS = 100;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isNotificationId(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * Validates the ids a client asks to mark read: a non-empty array of at most
 * MAX_NOTIFICATION_IDS UUIDs, de-duplicated. Anything else is null.
 */
export function parseNotificationIds(input: unknown): string[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_NOTIFICATION_IDS) return null;
  if (!input.every(isNotificationId)) return null;
  return [...new Set(input.map((id) => id.toLowerCase()))];
}

export function clampNotificationLimit(limit: unknown): number {
  const n = typeof limit === "number" && Number.isFinite(limit) ? Math.trunc(limit) : NOTIFICATION_PAGE_SIZE;
  return Math.min(Math.max(n, 1), 50);
}

function dataString(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Where an admin notification leads inside the admin app, or null. */
export function adminNotificationHref(
  n: Pick<NotificationItem, "type" | "sellerId" | "storeId"> & Partial<Pick<NotificationItem, "data">>
): string | null {
  const data = n.data ?? {};
  switch (n.type) {
    case "seller_created":
    case "store_deleted":
      return n.sellerId ? `/sellers/${encodeURIComponent(n.sellerId)}` : "/sellers";
    case "account_deletion_requested":
      return "/account-deletions";
    case "store_created":
    case "store_published":
    case "store_unpublished":
      return n.storeId ? `/stores/${encodeURIComponent(n.storeId)}` : "/stores";
    case "product_created": {
      // A grouped row (several products in one hour) opens the seller's products.
      const productId = dataString(data, "productId");
      if (productId && notificationCount(data) <= 1) return `/products/${encodeURIComponent(productId)}`;
      return n.sellerId ? `/products?seller=${encodeURIComponent(n.sellerId)}` : "/products";
    }
    case "integration_connected":
      return "/integrations";
    case "top_up_requested":
      return "/store-top-ups";
    case "top_up_paid":
      return n.sellerId ? `/sellers/${encodeURIComponent(n.sellerId)}` : "/sellers";
    case "referral_signup": {
      // The referrer's page lists everyone they brought; else the new seller.
      const referrerId = dataString(data, "referrerId");
      if (referrerId && UUID_RE.test(referrerId)) return `/referrals/${encodeURIComponent(referrerId)}`;
      return n.sellerId ? `/sellers/${encodeURIComponent(n.sellerId)}` : "/referrals";
    }
    case "feature_request_created":
      return "/roadmap";
    case "referral_payout_requested":
      return "/referrals?view=requests";
    case "partner_identity_submitted":
    case "tallaby_pay_kyc_submitted":
    case "talent_identity_submitted":
      return "/identity-checks";
    case "app_requested":
      return "/app-requests";
    case "theme_requested": {
      const requestId = dataString(data, "requestId");
      return requestId ? `/theme-requests/${encodeURIComponent(requestId)}` : "/theme-requests";
    }
    case "freelancer_service_submitted":
      return "/freelancers";
    case "freelancer_reported":
      return "/freelancers?tab=reports";
    case "talent_review_requested":
    case "talent_sending_paused":
      return "/freelancers?tab=refused";
    case "talent_chat_reported":
      return "/freelancers?tab=chats";
    case "talent_review_reported":
      return "/freelancers?tab=ratings";
    case "tallaby_pay_payout_requested":
      return "/tallaby-pay/payouts";
    case "tallaby_pay_refund_requested":
      return "/tallaby-pay/refunds";
    case "domain_order_stuck":
    case "registrar_credit_low":
    case "registrar_notice":
      return "/domains#bought";
    case "first_order_received":
    case "order_created": {
      const orderId = dataString(data, "orderId");
      return orderId ? `/orders/${encodeURIComponent(orderId)}` : "/orders";
    }
    case "partner_joined": {
      const partnerId = dataString(data, "partnerId");
      return partnerId ? `/referrals/${encodeURIComponent(partnerId)}` : "/referrals";
    }
    case "product_sign_in": {
      // `personName` and what they are come with withActivityNames; a deleted account has no page.
      const userId = dataString(data, "userId");
      if (!userId || !dataString(data, "personName")) return null;
      const id = encodeURIComponent(userId);
      if (data.product === "partners" && data.isPartner === true) return `/referrals/${id}`;
      return data.isSeller === true ? `/sellers/${id}` : `/customers/${id}`;
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Orders locked (ROADMAP.md F-84; owner 2026-11-16)
// ---------------------------------------------------------------------------

/**
 * Seller rows that name an order and add nothing while orders are locked:
 * hidden from the bell and never pushed then. `order_created` is not here: it
 * is masked instead (maskLockedOrderNotification).
 */
export const ORDER_DETAIL_TYPES = [
  "carrier_shipment_failed",
  "carrier_needs_attention",
  "deposit_reported",
  "deposit_paid",
  "whatsapp_order_confirmed",
  "whatsapp_order_cancelled",
  // Tallaby Pay rows name an order and its amount (0176)
  "tallaby_pay_sale_credited",
  "tallaby_pay_earnings_available",
  "tallaby_pay_refunded",
  "tallaby_pay_refund_declined",
] as const;

/**
 * Rows no longer shown or pushed to anyone. `first_order_top_up` (0159) asked for a
 * top-up after the first order, which stayed visible; since 2026-11-16 every
 * order's masked `order_created` row says the same, and the old text ("top up to
 * keep seeing new orders") is wrong for everyone. 0159's trigger still writes it.
 */
export const RETIRED_SELLER_TYPES = ["first_order_top_up"] as const;

const BELL_HIDDEN_UNLOCKED: readonly SellerNotificationType[] = [...RETIRED_SELLER_TYPES];
const BELL_HIDDEN_LOCKED: readonly SellerNotificationType[] = [...RETIRED_SELLER_TYPES, ...ORDER_DETAIL_TYPES];

/**
 * Types the seller's bell leaves out of its feed and unread count (and the
 * unread number a push carries): retired rows always, the order-detail rows
 * while the seller's orders are locked.
 */
export function hiddenSellerNotificationTypes(ordersLocked: boolean): readonly SellerNotificationType[] {
  return ordersLocked ? BELL_HIDDEN_LOCKED : BELL_HIDDEN_UNLOCKED;
}

/**
 * An `order_created` row for a seller whose orders are locked: its `data` is
 * replaced with `{ locked: true }`, so no order number, amount, customer or id
 * reaches the bell or a push. Set only by the server at read or dispatch time;
 * the row in the table is unchanged, so it shows in full once the seller
 * activates. Other rows pass through.
 */
export function maskLockedOrderNotification<T extends Pick<NotificationItem, "type" | "data">>(n: T): T {
  return n.type === "order_created" ? { ...n, data: { locked: true } } : n;
}

/** A masked `order_created` row (maskLockedOrderNotification). */
export function isLockedOrderNotification(n: Pick<NotificationItem, "type" | "data">): boolean {
  return n.type === "order_created" && n.data.locked === true;
}

/**
 * Where a seller notification leads inside the seller dashboard, or null. An
 * order row with its store opens that store's orders (`/stores/<id>/orders?order=`,
 * F-145d), a review or question row that store's reviews (`/stores/<id>/reviews`);
 * without one, the old `/orders` or `/reviews` address, which redirects to the
 * selected store. The page checks the store belongs to the session's seller.
 */
export function sellerNotificationHref(
  n: Pick<NotificationItem, "type" | "data"> & { storeId?: string | null },
): string | null {
  // Orders are locked: the new-order row leads to the top-up page, like first_order_top_up did.
  if (isLockedOrderNotification(n)) return "/wallet/top-up";
  switch (n.type) {
    case "order_created":
    case "carrier_shipment_failed":
    case "carrier_needs_attention":
    case "deposit_reported":
    case "deposit_paid":
    case "whatsapp_order_confirmed":
    case "whatsapp_order_cancelled": {
      const orderId = dataString(n.data, "orderId");
      const orders = n.storeId && UUID_RE.test(n.storeId) ? `/stores/${n.storeId}/orders` : "/orders";
      return orderId ? `${orders}?order=${encodeURIComponent(orderId)}` : orders;
    }
    case "first_order_top_up":
      return "/wallet/top-up";
    case "top_up_reminder":
      return "/wallet?topup=1";
    case "top_up_approved":
    case "top_up_rejected":
    case "welcome_gift_granted":
    case "welcome_gift_expiring":
    case "welcome_gift_expired":
      return "/wallet";
    case "plan_renewed":
    case "plan_renewal_failed":
    case "plan_ended":
      return "/settings/plan";
    case "app_renewed":
    case "app_renewal_failed":
    case "app_ended": {
      const storeId = dataString(n.data, "storeId");
      if (!storeId) return "/wallet";
      // The app's own page in the App Center (F-93), else the App Center.
      const app = getApp(dataString(n.data, "appKey") ?? "");
      return app ? appPaths.detail(encodeURIComponent(storeId), app) : `/stores/${encodeURIComponent(storeId)}/apps`;
    }
    case "question_received":
    case "review_received":
      // Reviews live under their store (F-145d); a row with no store keeps the old address (it redirects).
      return n.storeId && UUID_RE.test(n.storeId) ? `/stores/${n.storeId}/reviews` : "/reviews";
    case "referral_commission_earned":
    case "referral_payout_paid":
    case "referral_payout_rejected":
      return "/earn";
    case "low_stock": {
      // Products live under their store (F-87c). Rows carry the product's store since 0211; an older
      // row (or a product with no store) keeps the old path, which the dashboard sends to the selected store.
      const productId = dataString(n.data, "productId");
      const storeId = dataString(n.data, "storeId");
      const base = storeId ? `/stores/${encodeURIComponent(storeId)}/products` : "/products";
      return productId ? `${base}/inventory?product=${encodeURIComponent(productId)}` : `${base}/inventory`;
    }
    case "theme_request_updated":
      return themeRequestsPath(dataString(n.data, "storeId"));
    case "tallaby_pay_sale_credited":
    case "tallaby_pay_earnings_available":
    case "tallaby_pay_refunded":
    case "tallaby_pay_refund_declined":
    case "tallaby_pay_payout_paid":
    case "tallaby_pay_payout_rejected":
    case "tallaby_pay_kyc_verified":
    case "tallaby_pay_kyc_rejected":
      return tallabyPayEarningsPath(dataString(n.data, "storeId"));
    case "admin_message": {
      const link = dataString(n.data, "link");
      return link && isDashboardPath(link) ? link : null;
    }
    case "domain_live":
    case "domain_failed_refunded":
    case "domain_verify_email":
    case "domain_renewal_due":
    case "domain_renewed":
    case "domain_renewal_failed":
    case "domain_expired": {
      // The store's Website › Domain page (F-133); the page checks the store is the session seller's.
      const storeId = dataString(n.data, "storeId") ?? n.storeId ?? null;
      return storeId && UUID_RE.test(storeId) ? `/stores/${storeId}/website/domain` : "/stores";
    }
    case "supplier_price_low":
    case "supplier_disconnected": {
      if (!n.storeId || !UUID_RE.test(n.storeId)) return "/stores";
      if (n.type === "supplier_disconnected") return `/stores/${n.storeId}/apps`;
      const productId = dataString(n.data, "productId");
      return `/stores/${n.storeId}/products${productId && UUID_RE.test(productId) ? `/${productId}` : ""}`;
    }
    default:
      return null;
  }
}

/** The store's Tallaby Pay earnings page (F-100f), or the store list when the row names no valid store. */
function tallabyPayEarningsPath(storeId: string | null): string {
  return storeId && UUID_RE.test(storeId) ? `/stores/${encodeURIComponent(storeId)}/earnings` : "/stores";
}

/** How many events a grouped row stands for (`product_created`, 0116); 1 when unset. */
export function notificationCount(data: Record<string, unknown>): number {
  const value = data.count;
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 1;
}

/** Reads a string field of `data` for display, or "" when it is missing. */
export function notificationText(data: Record<string, unknown>, key: string): string {
  return dataString(data, key) ?? "";
}

/**
 * The ICU values of a seller bell row's `notifications.types.<type>` text.
 * Shared by the bell and the push dispatcher so both say the same thing.
 * `formatAmount` formats a decimal amount for the viewer's locale, in the
 * row's own `currency` when it has one (store-wallet amounts after the USD
 * switch); a row with none is EGP.
 */
export function sellerNotificationValues(
  data: Record<string, unknown>,
  formatAmount: (amount: string, currency: string | null) => string,
): Record<string, string | number> {
  const amount = notificationText(data, "amount");
  return {
    orderNumber: notificationText(data, "orderNumber"),
    amount: amount ? formatAmount(amount, notificationText(data, "currency") || null) : "",
    rating: typeof data.rating === "number" ? data.rating : 0,
    // Grouped rows (referral_commission_earned, one per day).
    count: notificationCount(data),
    // low_stock (0125): product name (+ variant) and the stock left.
    name: [notificationText(data, "name"), notificationText(data, "variantTitle")].filter(Boolean).join(" · "),
    stock: typeof data.stock === "number" ? data.stock : 0,
    // theme_request_updated (0156): in_progress | ready | declined, for an ICU select.
    status: notificationText(data, "status") || "other",
    // Buy a domain (0222, F-133).
    domain: notificationText(data, "domain"),
    // supplier_disconnected (0239): the provider key, for an ICU select.
    supplier: notificationText(data, "provider") || "other",
  };
}

// ---------------------------------------------------------------------------
// Admin messages to one seller (0131, F-06f)
// ---------------------------------------------------------------------------

export const ADMIN_MESSAGE_TITLE_MAX = 80;
export const ADMIN_MESSAGE_BODY_MAX = 500;
export const ADMIN_MESSAGE_LINK_MAX = 200;

/**
 * A path inside the seller dashboard: starts with one "/", no scheme, no
 * protocol-relative or backslash tricks, no whitespace or control characters.
 */
export function isDashboardPath(value: string): boolean {
  return (
    value.length <= ADMIN_MESSAGE_LINK_MAX &&
    /^\/(?![/\\])[^\s\\]*$/.test(value) &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f\u007f]/.test(value)
  );
}
