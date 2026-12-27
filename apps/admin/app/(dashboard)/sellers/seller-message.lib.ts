import { storeMayBeBillingOffline } from "@workspace/lib/billing/order-grace";
import { toWhatsAppNumber } from "@workspace/ui/lib/contact";

/**
 * The WhatsApp message Admin sends a seller from the sellers list and the
 * seller page (owner, 2026-11-08), in the seller's dialect. It starts with a
 * greeting for the time of day in Cairo and who is writing, on one line (owner,
 * 2026-11-17, 2026-12-27), then one of two endings (owner, 2026-12-04):
 *   - the seller's stores are offline for billing (the trial's days ended with
 *     no top-up, `sellerMessageOffline`): the store is offline because the wallet
 *     has no balance, and a top-up brings it back. The only time it asks for money;
 *   - everyone else: which store it is about (its name, and its link once it is
 *     public), then one question: is the setup done, or is help needed (owner,
 *     2026-12-27)? No list of setup steps.
 * No emoji. Pure: the facts come from seller-message.server.ts, and the time from `now`.
 */

/**
 * The seller activation rule (ROADMAP.md F-68/F-76): "active" once a top-up
 * succeeded or the balance was ever above zero, or on a paid plan, or while billing
 * is off; "pending" when a manual top-up waits for review. The message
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

/** Same rule as `orderLockState` (packages/lib/src/billing/order-lock.lib.ts), for many sellers at once. */
export function sellerMessageActivation(facts: {
  billingLive: boolean;
  /** An active paid plan (Basic or Pro, isPaidActive). */
  isPaid: boolean;
  hasTopUp: boolean;
  hasHadPositiveBalance: boolean;
  hasPendingTopUp: boolean;
}): SellerActivation {
  if (!facts.billingLive || facts.isPaid || facts.hasTopUp || facts.hasHadPositiveBalance) return "active";
  return facts.hasPendingTopUp ? "pending" : "needed";
}

/**
 * Same rule as orderLockState's `storeOffline` (packages/lib/src/billing/order-lock.lib.ts):
 * billing is on and the seller isn't activated ("needed"; "active" covers the
 * billing being off), the trial's days are over, and no manual top-up waits for review
 * ("pending" keeps the stores online).
 */
export function sellerMessageOffline(facts: {
  activation: SellerActivation;
  sellerCreatedAt: string | null | undefined;
  at?: Date;
}): boolean {
  return facts.activation === "needed" && storeMayBeBillingOffline(facts.sellerCreatedAt, facts.at ?? new Date());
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
  /** Who is writing; follows the greeting on the first line. */
  intro: string;
  /** Which store the message is about, for everyone whose stores aren't offline for billing. */
  followUp: (storeName: string) => string;
  /** The closing question of the follow-up. */
  question: string;
  /** The store is offline because the wallet has no balance. */
  offline: string;
  /** A top-up brings the store back. */
  offlineFix: string;
};

/**
 * Owner, 2026-11-17: short lines, as simple as possible. Owner, 2026-12-04: the
 * offline lines say the wallet has no balance. Owner, 2026-12-27: the follow-up
 * names the store and ends with a question the seller can answer.
 */
const COPY: Record<MessageDialect, MessageCopy> = {
  eg: {
    intro: `مع حضرتك ${SENDER_NAME} من منصة طلبي.`,
    followUp: (storeName) => `بتابع مع حضرتك تجهيز متجرك «${storeName}» اللي فتحته معانا.`,
    question: "خلصت تجهيزه، ولا محتاج مساعدة في أي خطوة؟",
    offline: "متجر حضرتك وقف مؤقتًا لأن المحفظة مفيهاش رصيد.",
    offlineFix: "اشحن المحفظة والمتجر يرجع يشتغل على طول.",
  },
  sa: {
    intro: `معك ${SENDER_NAME} من منصة طلبي.`,
    followUp: (storeName) => `أتابع معك تجهيز متجرك «${storeName}» اللي فتحته معنا.`,
    question: "خلّصت تجهيزه، ولا تحتاج مساعدة في أي خطوة؟",
    offline: "متجرك توقف مؤقتًا لأن المحفظة ما فيها رصيد.",
    offlineFix: "اشحن المحفظة ويرجع متجرك يشتغل على طول.",
  },
  gulf: {
    intro: `معك ${SENDER_NAME} من منصة طلبي.`,
    followUp: (storeName) => `أتابع معك تجهيز متجرك «${storeName}» اللي فتحته معنا.`,
    question: "خلّصت تجهيزه، ولا تحتاج مساعدة في أي خطوة؟",
    offline: "متجرك توقف مؤقتًا لأن المحفظة ما فيها رصيد.",
    offlineFix: "اشحن المحفظة ويرجع متجرك يشتغل على طول.",
  },
  levant: {
    intro: `معك ${SENDER_NAME} من منصة طلبي.`,
    followUp: (storeName) => `عم تابع معك تجهيز متجرك «${storeName}» اللي فتحته عنا.`,
    question: "خلّصت تجهيزه، ولا بدك مساعدة بأي خطوة؟",
    offline: "متجرك وقف مؤقتًا لأن المحفظة ما فيها رصيد.",
    offlineFix: "اشحن المحفظة وبيرجع متجرك يشتغل فورًا.",
  },
  msa: {
    intro: `معك ${SENDER_NAME} من منصة طلبي.`,
    followUp: (storeName) => `أتابع معك تجهيز متجرك «${storeName}» الذي فتحته معنا.`,
    question: "هل انتهيت من تجهيزه، أم تحتاج إلى مساعدة في أي خطوة؟",
    offline: "توقف متجرك مؤقتًا لعدم وجود رصيد في المحفظة.",
    offlineFix: "اشحن المحفظة ليعود متجرك إلى العمل فورًا.",
  },
};

export type SellerMessageInput = {
  dialect: MessageDialect;
  /** Kept for callers; the message doesn't use it (owner, 2026-11-16). */
  ownerName: string | null;
  storeName: string;
  /** The public store link, under the store's name; null (not published) = no link. */
  storeLink: string | null;
  activation: SellerActivation;
  /** Offline for billing (sellerMessageOffline); ignored unless `activation` is "needed". */
  offline: boolean;
  /** The dashboard's wallet page, added under the top-up line; null = no link. */
  walletUrl?: string | null;
  /** The moment the message is built, for the greeting; defaults to now. */
  now?: Date;
};

/** The message in the seller's dialect, greeting by the time of day in Cairo. */
export function buildSellerWhatsAppMessage(input: SellerMessageInput): string {
  const copy = COPY[input.dialect];
  const opening = `${messageGreeting(input.now ?? new Date())}، ${copy.intro}`;

  // A top-up in review ("pending") or an activated seller is never asked for money.
  if (input.offline && input.activation === "needed") {
    const lines = [opening, "", copy.offline, copy.offlineFix];
    if (input.walletUrl) lines.push(input.walletUrl);
    return lines.join("\n");
  }

  const lines = [opening, "", copy.followUp(input.storeName)];
  if (input.storeLink) lines.push(input.storeLink);
  lines.push("", copy.question);
  return lines.join("\n");
}
