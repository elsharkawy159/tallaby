/**
 * One-way platform switches (ROADMAP.md F-87a, docs/plans/stores-separation.md
 * §2.4). Code for a big data move ships dark and reads its switch; the
 * migration that moves the data turns the switch on as its last statement
 * (0163: `stores_catalog_split`, 0164: `stores_wallet_split`). Rows live in
 * `platform_switches` (0160). `tallaby_pay_live` (0175, F-100) is the Tallaby
 * Pay launch switch, turned on by the owner. Pure: safe to import anywhere.
 */
export const PLATFORM_SWITCHES = [
  "stores_catalog_split",
  "stores_wallet_split",
  "tallaby_pay_live",
  // Code sections (F-101): off until the owner turns it on. A missing row reads as off, so it needs no migration.
  "code_sections",
  // The website editor AI agent (F-83c): off until the owner turns it on. A missing row reads as off, so it needs no migration.
  "editor_agent",
  // The platform fee is taken when an order is delivered, or 14 days after it was created (owner, 2026-11-26).
  // Off until the owner turns it on. A missing row reads as off, so it needs no migration. Also read in
  // packages/db (FEE_ON_DELIVERY_SWITCH in wallet/fee-switch.ts), which cannot import this list.
  "fee_on_delivery",
  // Tallaby Souq indexing (F-118g, docs/plans/souq-marketplace.md §9): every Souq page is noindex until the owner
  // turns it on. A missing row reads as off, so it needs no migration.
  "souq_indexable",
  // Edit website › UI Blocks and Code Editor, and pasting a page (F-119); needs `code_sections` too.
  // On for every store since the owner's go-live of 2026-12-03. A missing row reads as off.
  "code_blocks",
  // A template is applied as Liquid for sellers who sign up after this is turned on (F-121f, owner 2026-12-02); needs
  // `code_sections` and `code_blocks` too. Off until the owner turns it on; `changed_at` is the moment that counts.
  "liquid_templates",
  // Tallaby Mate, the dashboard help chat (F-135, docs/plans/tallaby-mate.md §8): the kill switch. Every Mate route
  // answers "disabled" while it is off. Off until the owner turns it on. A missing row reads as off, so it needs no migration.
  "mate_enabled",
  // Store languages other than Arabic and English (F-144a): a store can't add one until the owner turns it on with
  // F-144b's Translations page. Off until then. A missing row reads as off, so it needs no migration.
  "store_languages_any",
  // The Liquid section library (F-146b): Edit website › Add › Sections lists only Liquid kit sections. Needs
  // `code_sections` and `code_blocks` too. Off until the owner turns it on. A missing row reads as off, so it needs no migration.
  "liquid_library",
  // An order's follow-up work (emails, WhatsApp, download links) is written to `job_outbox` (0219) with the order and
  // done by the backend, instead of sent once after it. Needs 0219. Off until the owner turns it on. A missing row reads as
  // off. Also read in packages/db (JOB_OUTBOX_SWITCH in outbox/outbox.server.ts), which cannot import this list.
  "job_outbox",
  // Which AI answers sellers (Admin › AI usage, docs/ai.md §6): both off is Gemini, `ai_claude` is Claude Haiku, and with
  // `ai_claude_sonnet` too it is Claude Sonnet. Read in packages/ai (choice.ts), which cannot import this list. A missing
  // row reads as off, so they need no migration.
  "ai_claude",
  "ai_claude_sonnet",
  // Buy a domain from Website › Domain (F-133, name.com): off until the owner turns it on after a sandbox test. A missing
  // row reads as off, so it needs no migration.
  "domain_purchase",
  // Freelancers in the seller menu (F-189): off until talent.tallaby.com has approved services. The page itself opens by
  // address either way. A missing row reads as off, so it needs no migration.
  "talent_open",
  // The two paid cart reminder apps (F-158): "Coming soon" in the App Center, no install and no message until the owner
  // turns one on in Admin › WhatsApp › Cart reminders. Need 0221. A missing row reads as off, so they need no migration.
  "cart_reminders_whatsapp",
  "cart_reminders_email",
  // Theme files (F-148): a theme's shared section files, snippets and shop pages (cart, catalog, blog…) in Liquid. Needs
  // `code_sections` too. While it is off every shop page is the fixed one. Off until the owner turns it on. A missing row
  // reads as off.
  "theme_files",
  // Supplier apps (F-99): connecting a supplier, adding its products, sending it orders. Off until the first supplier is
  // tested. The rules that keep supplier orders from other couriers don't depend on it. A missing row reads as off.
  "supplier_apps",
  // Joining Tallaby Partners at partners.tallaby.com (F-202a). Off until every app runs its code and 0243 is applied: the
  // older sign-up code looks for a referral code only among sellers. A missing row reads as off.
  "partners_open",
  // Tallaby's own sales employees on partners.tallaby.com (F-202d): signing in to /team and the email that invites them.
  // Their links count without it. Off until the owner opens it (docs/ops/partners-setup.md). A missing row reads as off.
  "sales_team_open",
  // Tallaby Chat on store websites (F-206, docs/plans/tallaby-chat.md): the kill switch. While it is off no store shows the
  // chat and its route answers 404. A store also needs a place on the pilot list (Admin). Needs 0256. A missing row reads as off.
  "tallaby_chat",
  // Tallaby Chat for other websites (F-206f, chat.tallaby.com): the kill switch. While it is off nobody can sign up and no
  // other website shows the chat. Needs 0259. A missing row reads as off.
  "tallaby_chat_external",
] as const;

export type PlatformSwitchKey = (typeof PLATFORM_SWITCHES)[number];

export function isPlatformSwitchKey(value: unknown): value is PlatformSwitchKey {
  return typeof value === "string" && (PLATFORM_SWITCHES as readonly string[]).includes(value);
}

/** Only a stored `true` turns a switch on: a missing row, NULL or any other value is off. */
export function switchEnabled(row: { enabled: unknown } | null | undefined): boolean {
  return row?.enabled === true;
}

/** Screens that may be tried on a dev server before launch. Never a switch that moves data or money. */
const LOCAL_SWITCHES: readonly PlatformSwitchKey[] = ["code_blocks", "mate_enabled"];

/**
 * On for this computer's dev server only: `LOCAL_SWITCHES_ON=code_blocks` (comma-separated) under `next dev`.
 * The stored switch, which every store shares, isn't touched; any other environment ignores it.
 */
export function isLocallyOn(key: PlatformSwitchKey, env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV !== "development" || !LOCAL_SWITCHES.includes(key)) return false;
  return (env.LOCAL_SWITCHES_ON ?? "").split(",").some((name) => name.trim() === key);
}
