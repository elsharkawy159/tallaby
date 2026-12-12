/**
 * Cash-on-delivery deposit (عربون), ROADMAP.md F-21 (owner approval 2026-11-12).
 * Pure; no DB imports.
 *
 * A store can ask COD orders for a deposit of a share of the order total (a
 * preset 10, 20 or 50 %, or any whole percent from 1 to 90, owner 2026-11-28),
 * rounded UP to the nearest 5 currency units (owner, 2026-10-29), never more
 * than the total; or a fixed amount in whole currency units (owner,
 * 2026-12-13), the same on every order, capped at the total and not rounded.
 * The customer pays it to the SELLER (their own card gateway,
 * or their own wallet / InstaPay with a screenshot); Tallaby never holds it
 * and the store wallet is never credited. The rest is cash on delivery. Money
 * in integer piastres (CLAUDE.md rule 7); the same numbers work for a store in
 * another currency (its "piastres" are its cents).
 *
 * The seller can limit where and when it is asked (owner, 2026-11-28): only
 * for, or everywhere except, a list of places (`EG`, `EG/CAIRO`, a country…,
 * see `@workspace/lib/places`), and only from an order total. With neither,
 * every COD order pays it, as before.
 *
 * The setting lives in `stores.settings.codDeposit = { percent | amount, places?, minTotal? }`
 * (exactly one of `percent` and `amount`), outside `settings.payments`, so code
 * that does not know it ignores it (the payments schema is strict and would
 * drop every method on an unknown key). The old `{ percent }` shape reads the
 * same. A fixed-amount order snapshots `deposit_percent = NULL` (0166 allows it).
 */
import type { OrderGatewayMeta } from "../payments/store-gateways.lib";

/** The one-tap choices in the dashboard; any whole percent in range is valid. */
export const DEPOSIT_PRESETS = [10, 20, 50] as const;
export const DEPOSIT_MIN_PERCENT = 1;
/** Something is always left to collect on delivery. Matches `orders_deposit_check` (0192). */
export const DEPOSIT_MAX_PERCENT = 90;
export type DepositPercent = number;

/** `orders.deposit_status` (0166). Awaiting → reported (customer says sent) → paid. */
export const DEPOSIT_STATUSES = ["awaiting", "reported", "paid"] as const;
export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];

/** An unpaid deposit order is cancelled after this (owner, 2026-11-12). */
export const DEPOSIT_EXPIRY_HOURS = 48;

/** 5 currency units, in piastres. */
const ROUND_TO = 500;

export const DEPOSIT_PLACE_MODES = ["only", "except"] as const;
export type DepositPlaceMode = (typeof DEPOSIT_PLACE_MODES)[number];
/** Enough for "every governorate but a few" or a list of countries. */
export const MAX_DEPOSIT_PLACES = 40;
/** The highest "from an order total of" a seller can set, in currency units. */
export const MAX_DEPOSIT_MIN_TOTAL = 10_000_000;
/** The highest fixed deposit a seller can set, in currency units. */
export const MAX_DEPOSIT_AMOUNT = 1_000_000;

/** A place key: a country code, then up to two path segments (`EG`, `EG/CAIRO`, `EG/CAIRO/nasr-city`). */
const PLACE_KEY_RE = /^[A-Z]{2}(?:\/[A-Za-z0-9_-]{1,60}){0,2}$/;

/** How much the deposit is: a share of the total, or a fixed amount (whole currency units). */
export type DepositRule = { percent: DepositPercent; amount?: never } | { amount: number; percent?: never };

export type CodDepositSetting = DepositRule & {
  /** Absent: everywhere. `only`: just these places. `except`: everywhere but these. */
  places?: { mode: DepositPlaceMode; keys: string[] };
  /** Absent: any total. Else asked only when the order total is at least this (currency units). */
  minTotal?: number;
};

export function isDepositPercent(value: unknown): value is DepositPercent {
  return typeof value === "number" && Number.isInteger(value) && value >= DEPOSIT_MIN_PERCENT && value <= DEPOSIT_MAX_PERCENT;
}

export function isDepositAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_DEPOSIT_AMOUNT;
}

/** `{ percent }` or `{ amount }`: exactly one, and valid; else null. */
function parseRule(r: Record<string, unknown>): DepositRule | null {
  const hasPercent = r.percent != null;
  if (hasPercent === (r.amount != null)) return null;
  if (hasPercent) return isDepositPercent(r.percent) ? { percent: r.percent } : null;
  return isDepositAmount(r.amount) ? { amount: r.amount } : null;
}

function parsePlaces(raw: unknown): CodDepositSetting["places"] | null | "invalid" {
  if (raw == null) return null;
  if (typeof raw !== "object") return "invalid";
  const { mode, keys } = raw as Record<string, unknown>;
  if (!(DEPOSIT_PLACE_MODES as readonly unknown[]).includes(mode) || !Array.isArray(keys)) return "invalid";
  if (keys.length === 0 || keys.length > MAX_DEPOSIT_PLACES) return "invalid";
  if (!keys.every((k) => typeof k === "string" && PLACE_KEY_RE.test(k))) return "invalid";
  return { mode: mode as DepositPlaceMode, keys: [...new Set(keys as string[])] };
}

function parseMinTotal(raw: unknown): number | null | "invalid" {
  if (raw == null) return null;
  return typeof raw === "number" && Number.isInteger(raw) && raw > 0 && raw <= MAX_DEPOSIT_MIN_TOTAL ? raw : "invalid";
}

/** The setting in its stored form (no empty optional keys), or null when it is not valid. */
export function normalizeCodDeposit(raw: unknown): CodDepositSetting | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const rule = parseRule(r);
  if (!rule) return null;
  const places = parsePlaces(r.places);
  const minTotal = parseMinTotal(r.minTotal);
  if (places === "invalid" || minTotal === "invalid") return null;
  return { ...rule, ...(places && { places }), ...(minTotal != null && { minTotal }) };
}

/** Whether a place key is the rule key or inside it (`EG/CAIRO/nasr-city` is in `EG/CAIRO` and `EG`). */
const placeIn = (place: string, key: string) => place === key || place.startsWith(`${key}/`);

/**
 * Whether this order pays the deposit: its total reaches `minTotal` and its
 * address place (resolveAddressPlace; null when unknown) passes the place rule.
 * An unknown place is in no list: `only` skips it, `except` asks.
 */
export function depositAppliesTo(
  setting: CodDepositSetting,
  order: { place: string | null | undefined; totalPiastres: number },
): boolean {
  if (setting.minTotal != null && !(order.totalPiastres >= setting.minTotal * 100)) return false;
  if (!setting.places) return true;
  const place = order.place;
  const listed = Boolean(place) && setting.places.keys.some((key) => placeIn(place!, key));
  return setting.places.mode === "only" ? listed : !listed;
}

export function isDepositStatus(value: unknown): value is DepositStatus {
  return typeof value === "string" && (DEPOSIT_STATUSES as readonly string[]).includes(value);
}

/** Not paid yet: the order must not ship. */
export function isDepositPending(status: string | null | undefined): boolean {
  return status === "awaiting" || status === "reported";
}

/**
 * The deposit for a total, capped at the total. A percent (a bare number or
 * `{ percent }`) is rounded up to the nearest 5
 * (`ceil(piastres × percent / 100 / 500) × 500`, all in integers); a fixed
 * `{ amount }` is taken as it is.
 */
export function computeDepositPiastres(totalPiastres: number, rule: DepositPercent | DepositRule): number {
  if (!Number.isFinite(totalPiastres) || totalPiastres <= 0) return 0;
  const total = Math.round(totalPiastres);
  if (typeof rule === "object" && rule.amount != null) return Math.min(total, Math.max(0, Math.round(rule.amount * 100)));
  const percent = typeof rule === "number" ? rule : (rule.percent ?? 0);
  const rounded = Math.ceil((total * percent) / (100 * ROUND_TO)) * ROUND_TO;
  return Math.min(total, rounded);
}

const toPiastres = (amount: string | number | null | undefined) => Math.round(Number(amount ?? 0) * 100);

/** The deposit and what is left to collect on delivery, from a total in currency units. */
export function splitDeposit(total: string | number, rule: DepositPercent | DepositRule): { depositPiastres: number; remainderPiastres: number } {
  const totalPiastres = Math.max(0, toPiastres(total));
  const depositPiastres = computeDepositPiastres(totalPiastres, rule);
  return { depositPiastres, remainderPiastres: totalPiastres - depositPiastres };
}

/** `stores.settings.codDeposit` when valid, else null (no deposit). */
export function parseCodDeposit(settings: unknown): CodDepositSetting | null {
  if (!settings || typeof settings !== "object") return null;
  return normalizeCodDeposit((settings as Record<string, unknown>).codDeposit);
}

/** A deposit can be paid only to the seller's own gateway or one of their transfer methods. */
export function depositPayable(checkout: { gateway?: OrderGatewayMeta | null; transfers?: Record<string, unknown> | null }): boolean {
  return Boolean(checkout.gateway) || Object.keys(checkout.transfers ?? {}).length > 0;
}

/** What storefront checkout asks for: the setting, only while COD is on and the deposit can be paid. */
export function codDepositFor(input: { codEnabled: boolean; setting: CodDepositSetting | null; payable: boolean }): CodDepositSetting | null {
  return input.codEnabled && input.setting && input.payable ? input.setting : null;
}

export type CodDepositChangeError = "invalid_percent" | "invalid_amount" | "invalid_rules" | "cod_off" | "no_payment_method";

/**
 * Store settings › Payment methods › Deposit: null turns it off; a setting (or,
 * as before, a bare percent) needs COD and a way to pay the seller.
 */
export function validateCodDepositChange(
  input: unknown,
  state: { codEnabled: boolean; payable: boolean },
): { success: true; data: CodDepositSetting | null } | { success: false; error: CodDepositChangeError } {
  if (input === null) return { success: true, data: null };
  const raw = typeof input === "number" ? { percent: input } : input;
  if (!raw || typeof raw !== "object") return { success: false, error: "invalid_percent" };
  const r = raw as Record<string, unknown>;
  if (r.amount != null && r.percent == null) {
    if (!isDepositAmount(r.amount)) return { success: false, error: "invalid_amount" };
  } else if (!isDepositPercent(r.percent)) {
    return { success: false, error: "invalid_percent" };
  }
  const data = normalizeCodDeposit(raw);
  if (!data) return { success: false, error: "invalid_rules" };
  if (!state.codEnabled) return { success: false, error: "cod_off" };
  if (!state.payable) return { success: false, error: "no_payment_method" };
  return { success: true, data };
}

type DepositColumns = {
  totalAmount: string | number | null;
  depositAmount: string | number | null;
  depositStatus: string | null;
};

/** Cash the courier collects for a COD order: the remainder once the deposit is paid, else the total. */
export function cashDuePiastres(order: DepositColumns): number {
  const total = Math.max(0, toPiastres(order.totalAmount));
  if (order.depositStatus !== "paid" || order.depositAmount == null) return total;
  return Math.max(0, total - toPiastres(order.depositAmount));
}

export type OrderDeposit = {
  percent: DepositPercent | null;
  status: DepositStatus;
  amountPiastres: number;
  remainderPiastres: number;
};

/** The order's deposit from its columns, or null when it has none. */
export function readOrderDeposit(order: DepositColumns & { depositPercent: number | null }): OrderDeposit | null {
  if (order.depositAmount == null || !isDepositStatus(order.depositStatus)) return null;
  const amountPiastres = Math.max(0, toPiastres(order.depositAmount));
  const total = Math.max(0, toPiastres(order.totalAmount));
  return {
    percent: isDepositPercent(order.depositPercent) ? order.depositPercent : null,
    status: order.depositStatus,
    amountPiastres,
    remainderPiastres: Math.max(0, total - amountPiastres),
  };
}

/** Orders created before this are past the 48 h window. */
export function depositCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - DEPOSIT_EXPIRY_HOURS * 60 * 60 * 1000);
}
