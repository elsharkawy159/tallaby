/**
 * Builds docs/whatsapp-messages.md: every WhatsApp message Tallaby sends
 * (templates and free replies through our number) or pre-fills in a wa.me
 * link (sent by a seller, shopper or admin from their own WhatsApp). Every
 * text comes from its source: the template list, the reply function, the lib
 * and app functions that build a message, or the apps' i18n files. Nothing is
 * copied by hand. Pure except for reading files under the repo root; the file
 * write is in whatsapp-catalog.ts, and src/whatsapp/messages-catalog.test.ts
 * fails while the doc is stale.
 *
 * Run: pnpm --filter @workspace/lib whatsapp:catalog
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { InvoiceData } from "../../../apps/admin/app/(dashboard)/orders/[id]/invoice/invoice.types";
import type { MessageDialect } from "../../../apps/admin/app/(dashboard)/sellers/seller-message.lib";
import type { OrderConfirmSource } from "../../../apps/dashboard/app/[locale]/(main)/orders/order-confirm.lib";
import { catalogWhatsAppHref } from "../src/catalog-share/catalog-share.lib";
import { DEFAULT_LEAD_TEMPLATES, leadProductsText, leadWhatsAppUrl, renderLeadMessage } from "../src/checkout-leads/checkout-leads.lib";
import { thankYouWhatsAppUrl } from "../src/stores/checkout-form.lib";
import { SUPPORT_WHATSAPP_URL } from "../src/support/contact.lib";
import { whatsAppReplyText, type WhatsAppReplyKind } from "../src/whatsapp/order-message.lib";
import {
  SELLER_SUPPORT_URL,
  SELLER_TOP_UP_URL,
  TEMPLATE_EXAMPLES,
  WHATSAPP_FOOTER,
  WHATSAPP_TEMPLATE_LIST,
  WHATSAPP_CART_URL,
  WHATSAPP_TRACKING_URL,
  renderTemplatePreview,
  templateButtonLabels,
  type TemplateParams,
  type WhatsAppTemplate,
  type WhatsAppTemplateName,
} from "../src/whatsapp/templates.lib";
import type {
  WhatsAppCatalogButton,
  WhatsAppCatalogData,
  WhatsAppCatalogMessage,
  WhatsAppCatalogText,
  WhatsAppCatalogVariant,
} from "../src/whatsapp/messages-catalog.types";

/**
 * The apps' pure message builders (their own imports are @workspace packages
 * only). Loaded with import(): the apps are CommonJS packages, and tsx can't
 * link their named exports statically from this ES module.
 */
export async function loadAppMessageBuilders() {
  const [invoice, sellerMessage, sellers, digital, orderConfirm] = await Promise.all([
    import("../../../apps/admin/app/(dashboard)/orders/[id]/invoice/arabic-invoice.lib"),
    import("../../../apps/admin/app/(dashboard)/sellers/seller-message.lib"),
    import("../../../apps/admin/app/(dashboard)/sellers/sellers.lib"),
    import("../../../apps/dashboard/app/[locale]/(main)/orders/digital/digital-delivery.lib"),
    import("../../../apps/dashboard/app/[locale]/(main)/orders/order-confirm.lib"),
  ]);
  return {
    buildWhatsAppOrderMessage: invoice.buildWhatsAppOrderMessage,
    buildSellerWhatsAppMessage: sellerMessage.buildSellerWhatsAppMessage,
    buildSellerWelcomeMessage: sellers.buildSellerWelcomeMessage,
    buildDigitalWhatsAppMessage: digital.buildDigitalWhatsAppMessage,
    renderOrderConfirmMessage: orderConfirm.renderOrderConfirmMessage,
    renderOrderDetailsMessage: orderConfirm.renderOrderDetailsMessage,
  };
}

export type AppMessageBuilders = Awaited<ReturnType<typeof loadAppMessageBuilders>>;

type Locale = "ar" | "en";
const LOCALES: readonly Locale[] = ["ar", "en"];

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const WHATSAPP_CATALOG_FILE = "docs/whatsapp-messages.md";
/** The same catalog as data, for the internal preview page (apps/ecommerce `/whatsapp-messages`). */
export const WHATSAPP_CATALOG_JSON_FILE = "packages/lib/src/whatsapp/messages-catalog.generated.json";
export const WHATSAPP_CATALOG_COMMAND = "pnpm --filter @workspace/lib whatsapp:catalog";

/** Twilio fee + Meta utility rate per message to an Egyptian number (docs/whatsapp.md D3). */
const COST_TEMPLATE = "≈ $0.0086 (Twilio $0.005 + Meta utility $0.0036, Egypt)";
/** Third-party rate for Meta marketing messages to Egypt; confirm it on Meta's own rate card (docs/whatsapp.md). */
const COST_MARKETING = "≈ $0.0694 (Twilio $0.005 + Meta marketing $0.0644, Egypt)";
const templateCost = (template: WhatsAppTemplate) => (template.category === "MARKETING" ? COST_MARKETING : COST_TEMPLATE);
const COST_REPLY = "$0.005 (Twilio fee; Meta is free inside the 24 h window)";
const COST_MANUAL = "Free (sent from the sender's own WhatsApp)";

// ── Automated templates ──────────────────────────────────────────────────

export interface TemplateTrigger {
  recipient: "Shopper" | "Seller";
  trigger: string;
  /** Who pays Tallaby for it, when anyone does. */
  billing: string;
}

/** When each template is sent (docs/whatsapp.md §2, §11). A new template needs an entry (the test checks it). */
export const WHATSAPP_TEMPLATE_TRIGGERS: Record<WhatsAppTemplateName, TemplateTrigger> = {
  tallaby_order_placed: {
    recipient: "Shopper",
    trigger: "An order is placed and is `pending` (waits for confirmation). The shopper confirms or cancels with the buttons.",
    billing: "Free for the seller (the order confirmation).",
  },
  tallaby_order_received: {
    recipient: "Shopper",
    trigger: "An order is placed that needs no confirmation (already confirmed, or paid online).",
    billing: "Free for the seller (the order confirmation).",
  },
  tallaby_order_confirmed: {
    recipient: "Shopper",
    trigger: "The seller or admin confirms the order. Not sent when the shopper confirmed by button (they get the free reply instead).",
    billing: "Status pack: $0.05 per order from the store wallet, once per order.",
  },
  tallaby_order_shipped: {
    recipient: "Shopper",
    trigger: "The order goes `shipped` (shipment picked up, or Bosta).",
    billing: "Status pack: $0.05 per order from the store wallet, once per order.",
  },
  tallaby_order_out_for_delivery: {
    recipient: "Shopper",
    trigger: "The order or its shipment goes `out_for_delivery`.",
    billing: "Status pack: $0.05 per order from the store wallet, once per order.",
  },
  tallaby_order_delivered: {
    recipient: "Shopper",
    trigger: "The order goes `delivered`.",
    billing: "Status pack: $0.05 per order from the store wallet, once per order.",
  },
  tallaby_order_cancelled: {
    recipient: "Shopper",
    trigger: "The order goes `cancelled` (seller, admin or system). Not sent when the shopper cancelled by button.",
    billing: "Status pack: $0.05 per order from the store wallet, once per order.",
  },
  tallaby_seller_store_offline: {
    recipient: "Seller",
    trigger:
      "Once ever per seller: their stores went offline because the trial ended without a top-up (hourly job, 10:00 to 21:00 Cairo, Arabic). See docs/whatsapp.md §11.",
    billing: "Tallaby pays.",
  },
  tallaby_cart_reminder: {
    recipient: "Shopper",
    trigger:
      "They reached checkout and left without ordering, in a store with the cart reminder app (1 to 3 per cart, 10:00 to 21:00 Cairo, Egyptian numbers, sent from the reminder number). See docs/whatsapp.md.",
    billing: "The seller pays per delivered message.",
  },
};

/** Every template uses the shared neutral sample (never a real seller's or customer's data). */
function templateSample(locale: Locale): TemplateParams {
  return { ...TEMPLATE_EXAMPLES[locale] };
}

function templateButtonRows(template: WhatsAppTemplate, locale: Locale): string[] {
  const labels = templateButtonLabels(template, locale);
  if (labels.length === 0) return ["No buttons."];
  const target = (i: number): string => {
    if (template.buttons === "confirm_cancel") return i === 0 ? "Quick reply: confirms the order" : "Quick reply: cancels the order";
    if (template.buttons === "track") return `URL: \`${WHATSAPP_TRACKING_URL}\` (signed order token)`;
    if (template.buttons === "cart") return `URL: \`${WHATSAPP_CART_URL}\` (signed reminder token)`;
    return `URL: \`${i === 0 ? SELLER_TOP_UP_URL : SELLER_SUPPORT_URL}\``;
  };
  return ["| Button | Does |", "| ------ | ---- |", ...labels.map((label, i) => `| ${label} | ${target(i)} |`)];
}

// ── Free replies (inside the 24 h window) ────────────────────────────────

const REPLY_TRIGGERS = {
  confirmed: "The shopper taps Confirm order and the order is confirmed.",
  cancelled: "The shopper taps Cancel order and the order is cancelled.",
  already_confirmed: "The shopper taps Confirm order on an order that is already confirmed.",
  already_cancelled: "The shopper taps Cancel order on an order that is already cancelled.",
  deposit_due: "The shopper taps Confirm order on an order that waits for its COD deposit.",
  refused: "The shopper taps a button but the order can no longer change that way.",
  opted_out: "The shopper sends STOP, إيقاف, إلغاء الاشتراك or unsubscribe.",
  opted_in: "The shopper sends START, تفعيل or ابدأ after opting out.",
  reminders_off: "The shopper sends STOP or إيقاف to the cart reminder number. Order messages go on.",
  reminders_on: "The shopper sends START or تفعيل to the cart reminder number after stopping reminders.",
} as const satisfies Record<WhatsAppReplyKind, string>;

const REPLY_KINDS = Object.keys(REPLY_TRIGGERS) as WhatsAppReplyKind[];

// ── Manual (wa.me) messages ──────────────────────────────────────────────

interface ManualMessage {
  id: string;
  title: string;
  from: string;
  to: string;
  where: string;
  /** Repo-relative file and a string on the line to point at. */
  source: { file: string; anchor: string };
  note?: string;
  /** The text per language (Arabic only when the message has no English). */
  texts: (app: AppMessageBuilders) => Partial<Record<Locale, string>> | { excerpt: string };
  /** Separate forms of one message for the JSON (the doc shows them joined in `texts`). */
  variants?: (app: AppMessageBuilders) => ManualVariant[];
}

interface ManualVariant {
  label: string;
  texts: Partial<Record<Locale, string>>;
}

const STORE: Record<Locale, string> = { ar: TEMPLATE_EXAMPLES.ar.store_name, en: TEMPLATE_EXAMPLES.en.store_name };
const CUSTOMER: Record<Locale, string> = { ar: TEMPLATE_EXAMPLES.ar.customer_name, en: TEMPLATE_EXAMPLES.en.customer_name };
const ORDER_NUMBER = TEMPLATE_EXAMPLES.en.order_number;
const STORE_URL = "https://rose-shop.tallaby.com";
const SAMPLE_PHONE = "01012345678";
const LEAD_ITEMS: Record<Locale, { title: string }[]> = {
  ar: [{ title: "مج حراري استانلس" }, { title: "شنطة قماش" }],
  en: [{ title: "Stainless travel mug" }, { title: "Canvas tote bag" }],
};

const ORDER_SAMPLE: Record<Locale, OrderConfirmSource> = {
  ar: {
    customerName: CUSTOMER.ar,
    customerPhone: SAMPLE_PHONE,
    orderNumber: ORDER_NUMBER,
    subtotal: "390",
    shippingCost: "60",
    discountAmount: "0",
    totalAmount: "450",
    currency: "EGP",
    lines: [
      { productName: "مج حراري استانلس", variantName: "وردي", quantity: 1 },
      { productName: "شنطة قماش", variantName: null, quantity: 2 },
    ],
    address: { line: "شارع إحسان عبد القدوس", area: "مصر الجديدة، القاهرة" },
  },
  en: {
    customerName: CUSTOMER.en,
    customerPhone: SAMPLE_PHONE,
    orderNumber: ORDER_NUMBER,
    subtotal: "390",
    shippingCost: "60",
    discountAmount: "0",
    totalAmount: "450",
    currency: "EGP",
    lines: [
      { productName: "Stainless travel mug", variantName: "Pink", quantity: 1 },
      { productName: "Canvas tote bag", variantName: null, quantity: 2 },
    ],
    address: { line: "Ihsan Abdel Quddous St", area: "Heliopolis, Cairo" },
  },
};

const INVOICE_SAMPLE = {
  order: {
    id: "00000000-0000-0000-0000-000000000000",
    orderNumber: ORDER_NUMBER,
    status: "pending",
    paymentStatus: "pending",
    paymentMethod: "cash_on_delivery",
    subtotal: "390",
    shippingCost: "60",
    discountAmount: "0",
    totalAmount: "450",
    createdAt: null,
    notes: null,
  },
  orderItems: [
    { id: "1", productName: "مج حراري استانلس", variantName: "وردي", quantity: 1, price: "190", subtotal: "190" },
    { id: "2", productName: "شنطة قماش", variantName: null, quantity: 2, price: "100", subtotal: "200" },
  ],
  customer: { fullName: CUSTOMER.ar, phone: SAMPLE_PHONE },
  address: { addressLine1: "شارع إحسان عبد القدوس", addressLine2: null, city: "مصر الجديدة", state: "Cairo" },
} as unknown as InvoiceData;

/** A fixed moment (15:00 Cairo) so the admin greeting doesn't change between runs. */
const FIXED_NOW = new Date("2026-12-08T13:00:00Z");

const i18nCache = new Map<string, Record<string, unknown>>();

/** A message from an app's `messages/<locale>.json`, with `{name}` placeholders filled. */
export function appMessage(app: "dashboard" | "ecommerce", locale: Locale, key: string, vars: Record<string, string> = {}): string {
  const file = path.join(REPO_ROOT, "apps", app, "messages", `${locale}.json`);
  let json = i18nCache.get(file);
  if (!json) {
    json = JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")) as Record<string, unknown>;
    i18nCache.set(file, json);
  }
  const value = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], json);
  if (typeof value !== "string") throw new Error(`whatsapp catalog: missing ${app} ${locale} message ${key}`);
  return value.replace(/\{(\w+)\}/g, (match, name: string) => vars[name] ?? match);
}

const both = (fn: (locale: Locale) => string): Record<Locale, string> => ({ ar: fn("ar"), en: fn("en") });

/** The `text` of a wa.me link. */
function linkText(url: string | null): string {
  if (!url) throw new Error("whatsapp catalog: no link");
  const text = new URL(url).searchParams.get("text");
  if (text === null) throw new Error(`whatsapp catalog: no text in ${url}`);
  return text;
}

/** Lines from the one starting with `anchor` to the first line that is exactly `end`. */
function sourceExcerpt(file: string, anchor: string, end: string): string {
  const lines = readFileSync(path.join(REPO_ROOT, file), "utf8").replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((line) => line.includes(anchor));
  if (start < 0) throw new Error(`whatsapp catalog: ${anchor} not found in ${file}`);
  const stop = lines.findIndex((line, i) => i > start && line === end);
  if (stop < 0) throw new Error(`whatsapp catalog: end of ${anchor} not found in ${file}`);
  return lines.slice(start, stop + 1).join("\n");
}

const DASH_ORDERS = "apps/dashboard/app/[locale]/(main)/orders";
const ADMIN = "apps/admin/app/(dashboard)";
const DIALECTS: readonly MessageDialect[] = ["eg", "sa", "gulf", "levant", "msa"];

/** The admin follow-up in each dialect, as a follow-up and with the offline ending. */
function adminSellerVariants(app: AppMessageBuilders): ManualVariant[] {
  return DIALECTS.flatMap((dialect) =>
    [false, true].map((offline) => ({
      label: `${dialect}, ${offline ? "offline" : "follow-up"}`,
      texts: {
        ar: app.buildSellerWhatsAppMessage({
          dialect,
          ownerName: null,
          storeName: STORE.ar,
          storeLink: STORE_URL,
          activation: "needed",
          offline,
          walletUrl: offline ? SELLER_TOP_UP_URL : null,
          now: FIXED_NOW,
        }),
      },
    })),
  );
}

const MANUAL_MESSAGES: readonly ManualMessage[] = [
  {
    id: "seller-order-confirm",
    title: "Ask the customer to confirm a new order",
    from: "Seller",
    to: "Shopper",
    where: "Dashboard › Orders: the WhatsApp confirm button on a new order (order card, order details, quick actions).",
    source: { file: `${DASH_ORDERS}/order-confirm.lib.ts`, anchor: "export const ORDER_CONFIRM_DEFAULTS" },
    note: "The default. A store can save its own text in Settings › Protection (`stores.settings.orderConfirm.template`, same `{placeholders}`).",
    texts: (app) => both((locale) => app.renderOrderConfirmMessage(null, { order: ORDER_SAMPLE[locale], storeName: STORE[locale], locale })),
  },
  {
    id: "seller-order-details",
    title: "Order details (order no longer new)",
    from: "Seller",
    to: "Shopper",
    where: "Dashboard › Orders: the WhatsApp button on an order past “new”.",
    source: { file: `${DASH_ORDERS}/order-confirm.lib.ts`, anchor: "export const ORDER_DETAILS_DEFAULTS" },
    texts: (app) => both((locale) => app.renderOrderDetailsMessage({ order: ORDER_SAMPLE[locale], storeName: STORE[locale], locale })),
  },
  {
    id: "seller-order-chat",
    title: "Order chat (fallback)",
    from: "Seller",
    to: "Shopper",
    where: "Dashboard › Orders: the WhatsApp button when the order has no confirm or details message.",
    source: { file: `${DASH_ORDERS}/order-details-dialog.client.tsx`, anchor: 't("whatsappText"' },
    texts: () => both((locale) => appMessage("dashboard", locale, "orders.details.whatsappText", { number: ORDER_NUMBER })),
  },
  {
    id: "seller-digital-links",
    title: "Digital product download links",
    from: "Seller",
    to: "Shopper",
    where: "Dashboard › Orders › order › Digital downloads: “Send on WhatsApp”.",
    source: { file: `${DASH_ORDERS}/digital/digital-delivery.lib.ts`, anchor: "export function buildDigitalWhatsAppMessage" },
    texts: (app) =>
      both((locale) =>
        app.buildDigitalWhatsAppMessage({
          locale,
          customerName: CUSTOMER[locale],
          storeName: STORE[locale],
          links: [
            {
              productName: locale === "ar" ? "كتاب الوصفات" : "Recipe e-book",
              url: "https://tallaby.com/d/sample-token",
              expiresAt: "2026-12-15T10:00:00Z",
            },
          ],
        }),
      ),
  },
  {
    id: "seller-manual-order-link",
    title: "Manual order link",
    from: "Seller",
    to: "Shopper",
    where: "Dashboard › Orders › New order: after creating an order link, “Send on WhatsApp”.",
    source: { file: `${DASH_ORDERS}/new/manual-order.client.tsx`, anchor: 't("linkMessage"' },
    note: "Text from `manualOrder.linkMessage` in the dashboard's messages files.",
    texts: () =>
      both((locale) =>
        appMessage("dashboard", locale, "manualOrder.linkMessage", {
          store: STORE[locale],
          number: ORDER_NUMBER,
          link: `${STORE_URL}/o/sample-token`,
        }),
      ),
  },
  {
    id: "seller-missed-order",
    title: "Missed order and pending cart reminder",
    from: "Seller",
    to: "Shopper",
    where: "Dashboard › Orders › Not completed and Pending carts: the WhatsApp button on a lead.",
    source: { file: "packages/lib/src/checkout-leads/checkout-leads.lib.ts", anchor: "export const DEFAULT_LEAD_TEMPLATES" },
    note: "The default. A store can save its own text on the Not completed page (`stores.settings.missedOrders.whatsappTemplate`).",
    texts: () =>
      both((locale) =>
        linkText(
          leadWhatsAppUrl(
            SAMPLE_PHONE,
            renderLeadMessage(DEFAULT_LEAD_TEMPLATES[locale], {
              name: CUSTOMER[locale],
              products: leadProductsText(LEAD_ITEMS[locale], locale),
              total: TEMPLATE_EXAMPLES[locale].total,
              store: STORE[locale],
              link: `${STORE_URL}/cart`,
            }),
          ),
        ),
      ),
  },
  {
    id: "shopper-thank-you",
    title: "Confirm my order (thank-you page)",
    from: "Shopper",
    to: "Seller",
    where: "Store website › thank-you page after checkout: the WhatsApp button to the store.",
    source: { file: "packages/lib/src/stores/checkout-form.lib.ts", anchor: "export const THANK_YOU_WHATSAPP_DEFAULTS" },
    texts: () =>
      both((locale) =>
        linkText(thankYouWhatsAppUrl({ storePhone: SAMPLE_PHONE, storeName: STORE[locale], orderNumber: ORDER_NUMBER, locale })),
      ),
  },
  {
    id: "shopper-catalog-share",
    title: "Share a store catalog",
    from: "Shopper",
    to: "Anyone",
    where: "Store website › catalog page (`/catalog/<token>`): Share › WhatsApp.",
    source: { file: "apps/ecommerce/app/[locale]/(shop)/storefront/[subdomain]/catalog/[token]/page.tsx", anchor: 't("shareText"' },
    texts: () =>
      both((locale) =>
        linkText(
          catalogWhatsAppHref(
            appMessage("ecommerce", locale, "catalogShare.shareText", {
              title: locale === "ar" ? "منتجات الشتاء" : "Winter picks",
              store: STORE[locale],
            }),
            `${STORE_URL}/catalog/sample-token`,
          ),
        ),
      ),
  },
  {
    id: "shopper-product-share",
    title: "Share a product",
    from: "Shopper",
    to: "Anyone",
    where: "Store website › product page: Share › WhatsApp (text, then the product link).",
    source: { file: "apps/ecommerce/components/product/share-product-popover.tsx", anchor: "api.whatsapp.com/send" },
    texts: () =>
      both(
        (locale) =>
          `${appMessage("ecommerce", locale, "product.share.shareText", { title: locale === "ar" ? "مج حراري استانلس" : "Stainless travel mug" })} ${STORE_URL}/products/travel-mug`,
      ),
  },
  {
    id: "seller-catalog-share",
    title: "Share a catalog",
    from: "Seller",
    to: "Anyone",
    where: "Dashboard › Marketing › Catalog: “Share on WhatsApp” after creating a catalog link.",
    source: { file: "apps/dashboard/app/[locale]/(main)/marketing/catalog/catalog-share.client.tsx", anchor: 't("whatsappMessage")' },
    note: "The catalog's title when it has one, else this default.",
    texts: () =>
      both((locale) => linkText(catalogWhatsAppHref(appMessage("dashboard", locale, "catalogShare.whatsappMessage"), `${STORE_URL}/catalog/sample-token`))),
  },
  {
    id: "seller-ai-builder-share",
    title: "Share my new store (AI Store Builder)",
    from: "Seller",
    to: "Anyone",
    where: "Dashboard › AI Store Builder: the done card's WhatsApp share.",
    source: { file: "apps/dashboard/app/[locale]/(builder)/ai-builder/_components/done-card.client.tsx", anchor: "ws.done.shareText" },
    texts: () => both((locale) => appMessage("dashboard", locale, "aiBuilder.ws.done.shareText", { url: STORE_URL })),
  },
  {
    id: "seller-referral-share",
    title: "Invite sellers (affiliate link)",
    from: "Seller",
    to: "Anyone",
    where: "Dashboard › Earn: the WhatsApp share of the referral link.",
    source: { file: "apps/dashboard/app/[locale]/(main)/earn/earn.client.tsx", anchor: 'const shareText = t("shareText"' },
    texts: () => both((locale) => appMessage("dashboard", locale, "earn.link.shareText", { url: "https://tallaby.com/?ref=ROSE10" })),
  },
  {
    id: "seller-support-chat",
    title: "Contact Tallaby support",
    from: "Seller",
    to: "Tallaby support",
    where: "Dashboard sidebar: the WhatsApp support link.",
    source: { file: "apps/dashboard/components/dashboard/support-chat-link.client.tsx", anchor: "export const useSupportWhatsAppUrl" },
    note: `Opens ${SUPPORT_WHATSAPP_URL}. Without a store: the “no store” first line instead.`,
    texts: () =>
      both((locale) =>
        [
          appMessage("dashboard", locale, "nav.supportMessage", { store: STORE[locale] }),
          appMessage("dashboard", locale, "nav.supportMessageStoreLink", { url: STORE_URL }),
          "",
          appMessage("dashboard", locale, "nav.supportMessageQuestion"),
        ].join("\n"),
      ),
  },
  {
    id: "seller-login-help",
    title: "Help signing in",
    from: "Seller",
    to: "Tallaby support",
    where: "Dashboard › sign-in and sign-up pages: the WhatsApp help link.",
    source: { file: "apps/dashboard/app/[locale]/login/auth-shell.client.tsx", anchor: 't("helpMessage")' },
    texts: () => both((locale) => appMessage("dashboard", locale, "auth.helpMessage")),
  },
  {
    id: "seller-custom-theme",
    title: "Ask for a custom theme",
    from: "Seller",
    to: "Tallaby support",
    where: "Dashboard › Website › Templates: the custom theme card.",
    source: { file: "apps/dashboard/app/[locale]/(main)/stores/[storeId]/website/templates/custom-theme-cta.tsx", anchor: "getSupportWhatsAppUrl(" },
    note: "Without a store name: the same sentence without the name (`messageNoStore`).",
    texts: () => both((locale) => appMessage("dashboard", locale, "websiteTemplates.customTheme.message", { store: STORE[locale] })),
  },
  {
    id: "seller-affiliate-question",
    title: "Question about affiliate commission",
    from: "Seller",
    to: "Tallaby support",
    where: "Dashboard › Earn: the withdraw card's WhatsApp link.",
    source: { file: "apps/dashboard/app/[locale]/(main)/earn/earn.data.tsx", anchor: "withdraw.supportMessage" },
    texts: () => both((locale) => appMessage("dashboard", locale, "earn.withdraw.supportMessage")),
  },
  {
    id: "seller-mate-escalation",
    title: "Ask a person (Tallaby Mate)",
    from: "Seller",
    to: "Tallaby support",
    where: "Dashboard › Tallaby Mate: “Ask on WhatsApp” under an answer (the question, max 500 characters).",
    source: { file: "apps/dashboard/components/mate/mate-messages.client.tsx", anchor: 't("whatsappMessage"' },
    texts: () =>
      both((locale) =>
        appMessage("dashboard", locale, "mate.panel.whatsappMessage", {
          question: locale === "ar" ? "كيف أضيف كوبون خصم؟" : "How do I add a coupon?",
        }),
      ),
  },
  {
    id: "admin-seller-message",
    title: "Admin follow-up to a seller",
    from: "Admin (Tallaby team)",
    to: "Seller",
    where: "Admin › Sellers: the WhatsApp button on the list and the seller page, and the sellers export link.",
    source: { file: `${ADMIN}/sellers/seller-message.lib.ts`, anchor: "export function buildSellerWhatsAppMessage" },
    note: "Arabic only, in the seller's dialect (from the store currency or phone). The greeting follows the Cairo hour (صباح الخير before noon). A seller whose stores are offline for billing gets the offline ending with the wallet link; everyone else gets the follow-up, with the store's link only when the store is published.",
    texts: (app) => ({
      ar: adminSellerVariants(app)
        .map((variant) => `[${variant.label}]\n${variant.texts.ar}`)
        .join("\n\n"),
    }),
    variants: adminSellerVariants,
  },
  {
    id: "admin-seller-welcome",
    title: "Admin welcome to a seller (fallback)",
    from: "Admin (Tallaby team)",
    to: "Seller",
    where: "Admin › Sellers: used when the follow-up message above could not be built.",
    source: { file: `${ADMIN}/sellers/sellers.lib.ts`, anchor: "export const buildSellerWelcomeMessage" },
    texts: (app) => ({ ar: app.buildSellerWelcomeMessage({ businessName: STORE.ar }, CUSTOMER.ar) }),
  },
  {
    id: "admin-order-invoice",
    title: "Admin order confirmation (order invoice)",
    from: "Admin (Tallaby team)",
    to: "Shopper",
    where: "Admin › Orders › Invoice: “Send on WhatsApp” under the invoice (the admin can edit the text first).",
    source: { file: `${ADMIN}/orders/[id]/invoice/arabic-invoice.lib.ts`, anchor: "export function buildWhatsAppOrderMessage" },
    texts: (app) => ({ ar: app.buildWhatsAppOrderMessage(INVOICE_SAMPLE) }),
  },
  {
    id: "admin-cart-reminder",
    title: "Admin pending cart reminder",
    from: "Admin (Tallaby team)",
    to: "Shopper",
    where: "Admin › Pending carts: the cart's WhatsApp reminder button.",
    source: { file: `${ADMIN}/pending-carts/pending-carts.lib.ts`, anchor: "export const buildCartReminderMessage" },
    note: "Shown as its source code: the module imports app-only paths, so the generator can't run it. Arabic only.",
    texts: () => ({
      excerpt: sourceExcerpt(`${ADMIN}/pending-carts/pending-carts.lib.ts`, "export const buildCartReminderMessage", "};"),
    }),
  },
];

/** Links that open a chat with no prefilled text, or share only a link or a title. */
const LINKS_WITHOUT_TEXT = [
  "Store website: the floating WhatsApp button (the seller writes its text in Apps › WhatsApp button; empty by default, `packages/lib/src/stores/whatsapp-button.lib.ts`), the footer, policy pages and the order page's “contact the store” link.",
  "Store templates: contact, tracking, services and pop-up sections link to the seller's number; a few (`designs/contact/contact-router.ts`, `designs/tracking/_shared.ts`) prefill a short topic such as “Track my order”, which the seller edits in the builder.",
  "Dashboard: the customer's WhatsApp in Orders › Customers; sharing the store link in Website and Domain (link only).",
  "Admin: the plain WhatsApp buttons on a customer profile and in a cart's contact card (no text).",
  "tallaby.com and the marketplace: the footer and contact links to Tallaby support (`https://wa.me/@tallaby`, `https://tallaby.com/wa/support`); blog share buttons (title and link only).",
];

// ── Rendering ────────────────────────────────────────────────────────────

function sourceRef(file: string, anchor: string): string {
  const lines = readFileSync(path.join(REPO_ROOT, file), "utf8").split(/\r?\n/);
  const index = lines.findIndex((line) => line.includes(anchor));
  if (index < 0) throw new Error(`whatsapp catalog: "${anchor}" not found in ${file}`);
  return `\`${file}:${index + 1}\``;
}

const fence = (text: string, lang = "text"): string => ["```" + lang, text, "```"].join("\n");
const LANGUAGE: Record<Locale, string> = { ar: "Arabic", en: "English" };

/** The full Markdown of docs/whatsapp-messages.md. */
export function buildWhatsAppCatalog(app: AppMessageBuilders): string {
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines);

  push(
    "# WhatsApp messages",
    "",
    `<!-- Generated by ${WHATSAPP_CATALOG_COMMAND} (packages/lib/scripts/whatsapp-catalog.lib.ts). Do not edit by hand. -->`,
    "",
    "Every WhatsApp message Tallaby sends or pre-fills, in Arabic and English, with a sample.",
    "",
    "- **Automated** messages go through Tallaby's own number (Twilio or Meta, docs/whatsapp.md): the approved templates and the short free replies after a button tap or STOP.",
    "- **Manual** messages are wa.me links with prefilled text. A seller, shopper or admin sends them from their own WhatsApp; Tallaby sends nothing and pays nothing.",
    "",
    `To change a message, change its source (linked under each message), then run \`${WHATSAPP_CATALOG_COMMAND}\`. This file is generated: do not edit it by hand. A test fails while it is stale.`,
    "",
    "Samples: customer Mona / منى, store Rose Shop / متجر الورد, order TB-10234. A template's body is shown raw (with `{{params}}`) and rendered; Twilio drops the footer.",
    "",
    "## Contents",
    "",
    "- [Summary](#summary)",
    "- [1. Automated: templates](#1-automated-templates)",
    "- [2. Automated: free replies](#2-automated-free-replies)",
    "- [3. Manual: wa.me messages](#3-manual-wame-messages)",
    "- [4. Links without text](#4-links-without-text)",
    "",
    "## Summary",
    "",
    "| Message | Channel | Recipient | Trigger | Cost per message |",
    "| ------- | ------- | --------- | ------- | ---------------- |",
  );
  for (const template of WHATSAPP_TEMPLATE_LIST) {
    const info = WHATSAPP_TEMPLATE_TRIGGERS[template.name as WhatsAppTemplateName];
    push(`| [\`${template.name}\`](#${template.name}) | Automated template | ${info.recipient} | ${info.trigger} | ${templateCost(template)} |`);
  }
  for (const kind of REPLY_KINDS) {
    push(`| [Reply: \`${kind}\`](#reply-${kind}) | Automated reply | Shopper | ${REPLY_TRIGGERS[kind]} | ${COST_REPLY} |`);
  }
  for (const message of MANUAL_MESSAGES) {
    push(`| [${message.title}](#${message.id}) | Manual (wa.me) | ${message.to} | ${message.from}: ${message.where} | ${COST_MANUAL} |`);
  }

  push("", "## 1. Automated: templates", "", `Utility templates in \`packages/lib/src/whatsapp/templates.lib.ts\`. Footer (Meta only): \`${WHATSAPP_FOOTER}\`.`, "");
  for (const template of WHATSAPP_TEMPLATE_LIST) {
    const info = WHATSAPP_TEMPLATE_TRIGGERS[template.name as WhatsAppTemplateName];
    push(
      `### ${template.name}`,
      "",
      `- **Recipient:** ${info.recipient}`,
      `- **When:** ${info.trigger}`,
      `- **Category:** ${template.category}`,
      `- **Billing:** ${info.billing}`,
      `- **Parameters:** ${template.params.map((p) => `\`${p}\``).join(", ")}`,
      `- **Source:** ${sourceRef("packages/lib/src/whatsapp/templates.lib.ts", `  ${template.name}: {`)}`,
      "",
    );
    for (const locale of LOCALES) {
      push(
        `#### ${LANGUAGE[locale]}`,
        "",
        "Body:",
        "",
        fence(template.copy[locale].body),
        "",
        "Sample:",
        "",
        fence(renderTemplatePreview(template, locale, templateSample(locale))),
        "",
        ...templateButtonRows(template, locale),
        "",
      );
    }
  }

  push(
    "## 2. Automated: free replies",
    "",
    `Free-form text sent through our number inside the 24 h window a shopper's message opens. Source: ${sourceRef("packages/lib/src/whatsapp/order-message.lib.ts", "export function whatsAppReplyText")}.`,
    "",
  );
  for (const kind of REPLY_KINDS) {
    push(`### Reply: ${kind}`, "", `- **When:** ${REPLY_TRIGGERS[kind]}`, "");
    for (const locale of LOCALES) {
      const vars = { orderNumber: ORDER_NUMBER, storeName: STORE[locale] };
      push(`${LANGUAGE[locale]}:`, "", fence(whatsAppReplyText(kind, locale, vars)), "");
    }
  }

  push("## 3. Manual: wa.me messages", "", "Prefilled text in a wa.me link; the sender can still edit it before sending.", "");
  for (const message of MANUAL_MESSAGES) {
    push(
      `### ${message.title}`,
      `<a id="${message.id}"></a>`,
      "",
      `- **From → to:** ${message.from} → ${message.to}`,
      `- **Where:** ${message.where}`,
      `- **Source:** ${sourceRef(message.source.file, message.source.anchor)}`,
      ...(message.note ? [`- **Note:** ${message.note}`] : []),
      "",
    );
    const texts = message.texts(app);
    if ("excerpt" in texts) {
      push(fence(texts.excerpt, "ts"), "");
      continue;
    }
    for (const locale of LOCALES) {
      const text = (texts as Partial<Record<Locale, string>>)[locale];
      if (text !== undefined) push(`${LANGUAGE[locale]}:`, "", fence(text), "");
    }
    if (!("en" in texts)) push("No English version.", "");
  }

  push("## 4. Links without text", "", ...LINKS_WITHOUT_TEXT.map((line) => `- ${line}`), "");
  return out.join("\n");
}

// ── Data (JSON) ──────────────────────────────────────────────────────────

const TALLABY_SENDER = WHATSAPP_FOOTER;

/** The tracking button's sample URL (the real one carries a signed order token). */
const SAMPLE_TRACKING_URL = WHATSAPP_TRACKING_URL.replace("{{1}}", "sample-token");

/** The body as the recipient sees it: the preview without the footer (Twilio drops it) and the buttons. */
function templateBody(template: WhatsAppTemplate, locale: Locale): string {
  const preview = renderTemplatePreview(template, locale, templateSample(locale));
  const footer = preview.lastIndexOf(`\n\n${WHATSAPP_FOOTER}`);
  if (footer < 0) throw new Error(`whatsapp catalog: no footer in the ${template.name} preview`);
  return preview.slice(0, footer);
}

function templateButtons(template: WhatsAppTemplate, locale: Locale): WhatsAppCatalogButton[] {
  return templateButtonLabels(template, locale).map((label, i): WhatsAppCatalogButton => {
    if (template.buttons === "confirm_cancel") return { kind: "quick_reply", label };
    if (template.buttons === "track") return { kind: "url", label, url: SAMPLE_TRACKING_URL };
    if (template.buttons === "cart") return { kind: "url", label, url: WHATSAPP_CART_URL.replace("{{1}}", "sample-token") };
    return { kind: "url", label, url: i === 0 ? SELLER_TOP_UP_URL : SELLER_SUPPORT_URL };
  });
}

function manualVariant(label: string | null, texts: Partial<Record<Locale, string>>): WhatsAppCatalogVariant {
  const variant: WhatsAppCatalogVariant = { label };
  for (const locale of LOCALES) {
    const text = texts[locale];
    if (text !== undefined) variant[locale] = { text, buttons: [] } satisfies WhatsAppCatalogText;
  }
  return variant;
}

/** Every message as data (messages-catalog.generated.json), from the same sources as the doc. */
export function buildWhatsAppCatalogData(app: AppMessageBuilders): WhatsAppCatalogData {
  const messages: WhatsAppCatalogMessage[] = [];

  for (const template of WHATSAPP_TEMPLATE_LIST) {
    const info = WHATSAPP_TEMPLATE_TRIGGERS[template.name as WhatsAppTemplateName];
    const variant: WhatsAppCatalogVariant = { label: null };
    for (const locale of LOCALES) variant[locale] = { text: templateBody(template, locale), buttons: templateButtons(template, locale) };
    messages.push({
      id: template.name,
      title: template.name,
      group: "automated_template",
      from: "Tallaby",
      recipient: info.recipient,
      sender: TALLABY_SENDER,
      trigger: info.trigger,
      cost: `${templateCost(template)}. ${info.billing}`,
      source: "packages/lib/src/whatsapp/templates.lib.ts",
      variants: [variant],
    });
  }

  for (const kind of REPLY_KINDS) {
    const variant: WhatsAppCatalogVariant = { label: null };
    for (const locale of LOCALES) {
      variant[locale] = { text: whatsAppReplyText(kind, locale, { orderNumber: ORDER_NUMBER, storeName: STORE[locale] }), buttons: [] };
    }
    messages.push({
      id: `reply-${kind}`,
      title: `Reply: ${kind}`,
      group: "automated_reply",
      from: "Tallaby",
      recipient: "Shopper",
      sender: TALLABY_SENDER,
      trigger: REPLY_TRIGGERS[kind],
      cost: COST_REPLY,
      source: "packages/lib/src/whatsapp/order-message.lib.ts",
      variants: [variant],
    });
  }

  for (const message of MANUAL_MESSAGES) {
    const texts = message.texts(app);
    const base: WhatsAppCatalogMessage = {
      id: message.id,
      title: message.title,
      group: "manual",
      from: message.from,
      recipient: message.to,
      sender: `${message.from} → ${message.to}`,
      trigger: message.where,
      cost: COST_MANUAL,
      source: message.source.file,
      ...(message.note ? { note: message.note } : {}),
      variants: [],
    };
    if ("excerpt" in texts) {
      messages.push({ ...base, excerpt: texts.excerpt });
      continue;
    }
    base.variants = message.variants
      ? message.variants(app).map((variant) => manualVariant(variant.label, variant.texts))
      : [manualVariant(null, texts as Partial<Record<Locale, string>>)];
    messages.push(base);
  }

  return { generatedBy: WHATSAPP_CATALOG_COMMAND, messages };
}

/** The JSON file's text (stable key order, trailing newline). */
export function buildWhatsAppCatalogJson(app: AppMessageBuilders): string {
  return `${JSON.stringify(buildWhatsAppCatalogData(app), null, 2)}\n`;
}

/** Counts for the report and the test. */
export const WHATSAPP_CATALOG_COUNTS = {
  templates: WHATSAPP_TEMPLATE_LIST.length,
  replies: REPLY_KINDS.length,
  manual: MANUAL_MESSAGES.length,
};
