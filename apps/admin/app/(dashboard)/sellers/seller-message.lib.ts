import { orderGraceDays, storeMayBeBillingOffline } from "@workspace/lib/billing/order-grace";
import { toWhatsAppNumber } from "@workspace/ui/lib/contact";

/**
 * The WhatsApp message Admin sends a seller from the sellers list and the
 * seller page (owner, 2026-11-08), in the seller's dialect. It starts with a
 * greeting for the time of day in Cairo and who is writing (owner, 2026-11-17),
 * then (owner, 2026-12-01):
 *   - when the seller's stores are offline for billing (the trial's days ended
 *     with no top-up, `sellerMessageOffline`), why, and that a wallet top-up
 *     brings them back. This is the only time it asks for money;
 *   - the setup steps still open, at most three, numbered;
 *   - neither: the follow-up sentence, as before.
 * No emoji. Pure: the facts come from seller-message.server.ts, and the time from `now`.
 */

/**
 * A setup step the message can list, in the dashboard checklist's order
 * (STORE_SETUP_STEP_KEYS in packages/lib/src/sellers/store-setup.lib.ts):
 * product, theme, store identity. The optional steps (domain, SEO) are left out,
 * and so is the wallet: the message only asks for a top-up when the stores are offline.
 */
export type SellerSetupStep = "product" | "theme" | "identity";

/** The most steps one message lists. */
export const MAX_MESSAGE_STEPS = 3;

/**
 * The seller activation rule (ROADMAP.md F-68/F-76): "active" once a top-up
 * succeeded or the balance was ever above zero, or on Pro, or while the USD
 * switch is off; "pending" when a manual top-up waits for review. The message
 * only uses "pending", to acknowledge a top-up the seller already sent.
 */
export type SellerActivation = "needed" | "pending" | "active";

export type MessageCountry = "EG" | "SA" | "AE" | "KW" | "QA" | "BH" | "OM" | "JO" | "PS" | "LB" | "SY";
export type MessageDialect = "eg" | "sa" | "gulf" | "levant" | "msa";

const COUNTRY_DIALECT: Record<MessageCountry, MessageDialect> = {
  EG: "eg",
  SA: "sa",
  AE: "gulf",
  KW: "gulf",
  QA: "gulf",
  BH: "gulf",
  OM: "gulf",
  JO: "levant",
  PS: "levant",
  LB: "levant",
  SY: "levant",
};

/** A store selling in one of these (F-61b) is taken to be in that country. EGP is the default, so it says nothing. */
const STORE_CURRENCY_COUNTRY: Partial<Record<string, MessageCountry>> = {
  SAR: "SA",
  AED: "AE",
  KWD: "KW",
  QAR: "QA",
  BHD: "BH",
  OMR: "OM",
};

/** Dialing codes, longest first. */
const DIALING_CODES: Array<[string, MessageCountry]> = [
  ["966", "SA"],
  ["971", "AE"],
  ["965", "KW"],
  ["974", "QA"],
  ["973", "BH"],
  ["968", "OM"],
  ["962", "JO"],
  ["970", "PS"],
  ["961", "LB"],
  ["963", "SY"],
  ["20", "EG"],
];

/** The country of a phone number, from its dialing code; null when unknown or not a number. */
export function countryFromPhone(phone: string | null | undefined): MessageCountry | null {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  return DIALING_CODES.find(([code]) => number.startsWith(code))?.[1] ?? null;
}

/**
 * The seller's country, from what Tallaby stores (there is no country column):
 *   1. the primary store's selling currency (F-61b), when it is a Gulf currency;
 *   2. the dialing code of the first valid phone (owner's, then the support line);
 *   3. no usable phone at all and the store sells in EGP: Egypt;
 *   4. otherwise null (unknown): Modern Standard Arabic.
 */
export function resolveMessageCountry(input: {
  storeCurrency: string | null | undefined;
  phones: Array<string | null | undefined>;
}): MessageCountry | null {
  const byCurrency = input.storeCurrency ? STORE_CURRENCY_COUNTRY[input.storeCurrency] : undefined;
  if (byCurrency) return byCurrency;
  const phone = input.phones.find((value) => toWhatsAppNumber(value) !== null);
  if (phone) return countryFromPhone(phone);
  return !input.storeCurrency || input.storeCurrency === "EGP" ? "EG" : null;
}

export const dialectFor = (country: MessageCountry | null): MessageDialect =>
  country ? COUNTRY_DIALECT[country] : "msa";

/** The open setup steps, in the dashboard checklist's order (product, theme, identity); empty when all are done. */
export function sellerMessageSteps(facts: {
  hasActiveProduct: boolean;
  templateChosen: boolean;
  identitySet: boolean;
}): SellerSetupStep[] {
  const done: Record<SellerSetupStep, boolean> = {
    product: facts.hasActiveProduct,
    theme: facts.templateChosen,
    identity: facts.identitySet,
  };
  return (["product", "theme", "identity"] as const).filter((step) => !done[step]).slice(0, MAX_MESSAGE_STEPS);
}

/** Same rule as `orderLockState` (packages/lib/src/billing/order-lock.lib.ts), for many sellers at once. */
export function sellerMessageActivation(facts: {
  usdLive: boolean;
  isPro: boolean;
  hasTopUp: boolean;
  hasHadPositiveBalance: boolean;
  hasPendingTopUp: boolean;
}): SellerActivation {
  if (!facts.usdLive || facts.isPro || facts.hasTopUp || facts.hasHadPositiveBalance) return "active";
  return facts.hasPendingTopUp ? "pending" : "needed";
}

/** The seller's stores are offline for billing, with the length of the trial that ended. */
export type SellerMessageOffline = { trialDays: number };

/**
 * Same rule as orderLockState's `storeOffline` (packages/lib/src/billing/order-lock.lib.ts):
 * the USD switch is on and the seller isn't activated ("needed"; "active" covers the
 * switch being off), the trial's days are over, and no manual top-up waits for review
 * ("pending" keeps the stores online). Null when the stores aren't offline for billing.
 */
export function sellerMessageOffline(facts: {
  activation: SellerActivation;
  sellerCreatedAt: string | null | undefined;
  at?: Date;
}): SellerMessageOffline | null {
  if (facts.activation !== "needed") return null;
  if (!storeMayBeBillingOffline(facts.sellerCreatedAt, facts.at ?? new Date())) return null;
  return { trialDays: orderGraceDays(facts.sellerCreatedAt) };
}

/** The first word of the owner's name, else null. */
export const firstName = (name: string | null | undefined): string | null => name?.trim().split(/\s+/)[0] || null;

/** Who the message is from (owner, 2026-11-17). */
const SENDER_NAME = "عمر";

const CAIRO_HOUR = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hour: "numeric", hourCycle: "h23" });

/**
 * The greeting for the time of day in Cairo, whatever the server's timezone
 * (owner, 2026-11-17): before 12:00 noon "صباح الخير", from 12:00 on "مساء الخير".
 */
export function messageGreeting(now: Date): string {
  const hour = Number(CAIRO_HOUR.formatToParts(now).find((part) => part.type === "hour")?.value);
  return hour < 12 ? "صباح الخير" : "مساء الخير";
}

type MessageCopy = {
  /** Added after the greeting on the first line. */
  greetingSuffix: string;
  /** Who is writing. */
  intro: string;
  /** The follow-up sentence, when there is nothing else to say. */
  followUp: string;
  /** Why the stores are offline; `days` is the trial's length, already worded ("7 أيام"). */
  offline: (days: string) => string;
  /** A top-up brings the stores back. */
  offlineFix: string;
  /** Before the open steps: one step, or more (then numbered). */
  stepsIntro: { one: string; many: string };
  steps: Record<SellerSetupStep, string>;
  /** The noun after a number of days outside 3–10 ("يوم" in dialect, "يومًا" in MSA). */
  manyDays: string;
};

/**
 * Owner, 2026-11-17: short lines, as simple as possible; Egypt uses the owner's
 * own words. Owner, 2026-12-01: the offline lines and the open steps, no emoji.
 */
const COPY: Record<MessageDialect, MessageCopy> = {
  eg: {
    greetingSuffix: " يا فندم",
    intro: `مع حضرتك ${SENDER_NAME} من منصة طلبي`,
    followUp: "حضرتك سجلت معانا، وبتابع معاك لو محتاج أي مساعدة.",
    offline: (days) => `فترة التجربة (${days}) خلصت من غير شحن للمحفظة، فالمتجر وقف مؤقتًا.`,
    offlineFix: "لو حضرتك شحنت المحفظة، المتجر يرجع يشتغل على طول.",
    stepsIntro: {
      one: "فاضل خطوة واحدة ومتجر حضرتك يبقى جاهز:",
      many: "فاضل خطوات بسيطة ومتجر حضرتك يبقى جاهز:",
    },
    steps: { product: "ضيف أول منتج", theme: "اختار تصميم للمتجر", identity: "ضيف شعار المتجر وألوانه" },
    manyDays: "يوم",
  },
  sa: {
    greetingSuffix: "",
    intro: `معك ${SENDER_NAME} من منصة طلبي`,
    followUp: "سجّلت معنا، وأتابع معك إذا احتجت أي مساعدة.",
    offline: (days) => `انتهت فترة التجربة (${days}) بدون شحن المحفظة، فتوقف متجرك مؤقتًا.`,
    offlineFix: "اشحن المحفظة ويرجع متجرك يشتغل على طول.",
    stepsIntro: { one: "باقي خطوة وحدة ويصير متجرك جاهز:", many: "باقي خطوات بسيطة ويصير متجرك جاهز:" },
    steps: { product: "أضف أول منتج", theme: "اختر تصميم لمتجرك", identity: "أضف شعار متجرك وألوانه" },
    manyDays: "يوم",
  },
  gulf: {
    greetingSuffix: "",
    intro: `معك ${SENDER_NAME} من منصة طلبي`,
    followUp: "سجّلت معنا، وأتابع معك إذا احتجت أي مساعدة.",
    offline: (days) => `انتهت فترة التجربة (${days}) بدون شحن المحفظة، فتوقف متجرك مؤقتًا.`,
    offlineFix: "اشحن المحفظة ويرجع متجرك يشتغل على طول.",
    stepsIntro: { one: "باقي خطوة وحدة ويصير متجرك جاهز:", many: "باقي خطوات بسيطة ويصير متجرك جاهز:" },
    steps: { product: "أضف أول منتج", theme: "اختر تصميم لمتجرك", identity: "أضف شعار متجرك وألوانه" },
    manyDays: "يوم",
  },
  levant: {
    greetingSuffix: "",
    intro: `معك ${SENDER_NAME} من منصة طلبي`,
    followUp: "سجّلت عنا، وعم تابع معك إذا بدك أي مساعدة.",
    offline: (days) => `خلصت فترة التجربة (${days}) بدون شحن المحفظة، فوقف متجرك مؤقتًا.`,
    offlineFix: "اشحن المحفظة وبيرجع متجرك يشتغل فورًا.",
    stepsIntro: { one: "باقي خطوة وحدة وبيصير متجرك جاهز:", many: "باقي كم خطوة بسيطة وبيصير متجرك جاهز:" },
    steps: { product: "ضيف أول منتج", theme: "اختار تصميم لمتجرك", identity: "ضيف شعار متجرك وألوانه" },
    manyDays: "يوم",
  },
  msa: {
    greetingSuffix: "",
    intro: `معك ${SENDER_NAME} من منصة طلبي`,
    followUp: "لقد سجّلت معنا، وأتابع معك إن احتجت أي مساعدة.",
    offline: (days) => `انتهت فترة التجربة (${days}) دون شحن المحفظة، لذلك توقف متجرك مؤقتًا.`,
    offlineFix: "اشحن المحفظة ليعود متجرك إلى العمل فورًا.",
    stepsIntro: { one: "بقيت خطوة واحدة ليصبح متجرك جاهزًا:", many: "بقيت خطوات بسيطة ليصبح متجرك جاهزًا:" },
    steps: { product: "أضف أول منتج", theme: "اختر تصميمًا لمتجرك", identity: "أضف شعار متجرك وألوانه" },
    manyDays: "يومًا",
  },
};

/** "7 أيام", "14 يوم" / "14 يومًا": the plural noun only follows 3 to 10. */
const trialDaysLabel = (days: number, copy: MessageCopy) => `${days} ${days >= 3 && days <= 10 ? "أيام" : copy.manyDays}`;

export type SellerMessageInput = {
  dialect: MessageDialect;
  /** Kept for callers; the message doesn't use them (owner, 2026-11-16). */
  ownerName: string | null;
  storeName: string;
  storeLink: string | null;
  /** The open setup steps (sellerMessageSteps); only the first MAX_MESSAGE_STEPS are listed. */
  steps: readonly SellerSetupStep[];
  activation: SellerActivation;
  /** Offline for billing (sellerMessageOffline); ignored unless `activation` is "needed". */
  offline: SellerMessageOffline | null;
  /** The dashboard's wallet page, added under the top-up line; null = no link. */
  walletUrl?: string | null;
  /** The moment the message is built, for the greeting; defaults to now. */
  now?: Date;
};

/** The message in the seller's dialect, greeting by the time of day in Cairo. */
export function buildSellerWhatsAppMessage(input: SellerMessageInput): string {
  const copy = COPY[input.dialect];
  const greeting = messageGreeting(input.now ?? new Date());
  const lines = [`${greeting}${copy.greetingSuffix}`, copy.intro];

  // A top-up in review ("pending") or an activated seller is never asked for money.
  const offline = input.activation === "needed" ? input.offline : null;
  if (offline) {
    lines.push(copy.offline(trialDaysLabel(offline.trialDays, copy)), copy.offlineFix);
    if (input.walletUrl) lines.push(input.walletUrl);
  }

  const steps = input.steps.slice(0, MAX_MESSAGE_STEPS);
  if (steps.length === 1) lines.push(copy.stepsIntro.one, copy.steps[steps[0]!]);
  else if (steps.length > 1)
    lines.push(copy.stepsIntro.many, ...steps.map((step, index) => `${index + 1}. ${copy.steps[step]}`));

  if (!offline && !steps.length) lines.push(copy.followUp);
  return lines.join("\n");
}
