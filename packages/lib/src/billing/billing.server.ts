import { billingSettings, db, desc, eq, exchangeRates } from "@workspace/db";
import { createTtlMemo, SETTINGS_MEMO_TTL_MS } from "../utils/ttl-memo.server";
import { egpRateFromResponse, exchangeRateSource, type BillingState } from "./billing.lib";

/**
 * Billing settings and the current exchange rate (ROADMAP.md F-56b). Read
 * fresh, not cached: a top-up quote and an order fee must see the switch and
 * the Admin's rate as soon as they change. Server-only. Page renders and
 * read-only displays use `getBillingStateForDisplay` instead.
 */
export async function getBillingState(): Promise<BillingState> {
  const [[settings], [latest]] = await Promise.all([
    db.select().from(billingSettings).limit(1),
    db.select().from(exchangeRates).orderBy(desc(exchangeRates.fetchedAt)).limit(1),
  ]);
  const override = settings?.rateOverride ? Number(settings.rateOverride) : null;
  const fetched = latest ? Number(latest.marketRate) : null;
  const billingLive = settings?.billingLive === true;
  const egpRate = settings?.egpConversionRate ? Number(settings.egpConversionRate) : null;
  return {
    billingLive,
    usdLive: billingLive,
    egpConversionRate: egpRate !== null && Number.isFinite(egpRate) && egpRate > 0 ? egpRate : null,
    marketRate: override ?? fetched ?? (settings?.conversionRate ? Number(settings.conversionRate) : null),
    taxEnabled: settings?.taxEnabled === true,
    taxRateBps: settings?.taxRateBps ?? 1400,
    rateFetchedAt: latest?.fetchedAt ?? null,
  };
}

const displayMemo = createTtlMemo<"billing", BillingState>(SETTINGS_MEMO_TTL_MS);

/**
 * `getBillingState` kept in this server process's memory for 60 s, for page
 * renders and read-only displays only (owner, 2026-11-30): what a seller sees
 * may be up to 60 s behind the switch or the Admin's rate. A failed read is not
 * kept. Never use it for a fee, a top-up, an order, a plan or app charge, a
 * ledger write or a cron: those call `getBillingState`.
 */
export function getBillingStateForDisplay(): Promise<BillingState> {
  return displayMemo.get("billing", getBillingState);
}

/**
 * Saves the current market rate. Only the cron calls this, every 3 hours;
 * everything else reads the saved row, so no page calls the provider. A failed
 * or implausible fetch saves nothing, so the last good rate stays in use and the
 * caller can alert the Admin. Never log the URL: it can hold the API key.
 */
export async function refreshExchangeRate(
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true; rate: number } | { ok: false; reason: string }> {
  try {
    const { url, source } = exchangeRateSource(process.env.EXCHANGE_RATE_API_KEY);
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return { ok: false, reason: `http_${response.status}` };
    const rate = egpRateFromResponse(await response.json());
    if (rate === null) return { ok: false, reason: "bad_response" };
    await db.insert(exchangeRates).values({ marketRate: rate.toFixed(4), source });
    return { ok: true, rate };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.name : "unknown" };
  }
}

/** Admin › Billing: an optional fixed rate (and, for old callers, the tax switch, unused since EGP top-ups have no VAT). Numbers already validated by the caller. */
export async function updateBillingSettings(
  input: {
    rateOverride: number | null;
    taxEnabled?: boolean;
    updatedBy: string;
  },
  q: Pick<typeof db, "update"> = db,
): Promise<void> {
  await q
    .update(billingSettings)
    .set({
      rateOverride: input.rateOverride === null ? null : input.rateOverride.toFixed(4),
      ...(input.taxEnabled === undefined ? {} : { taxEnabled: input.taxEnabled }),
      updatedBy: input.updatedBy,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(billingSettings.id, true));
}
