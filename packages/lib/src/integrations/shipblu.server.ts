import { randomBytes } from "node:crypto";
import { and, db, eq, sql, storeIntegrations, stores } from "@workspace/db";
import {
  checkShipbluKey,
  createShipbluWebhook,
  deleteShipbluWebhook,
  redactShipbluKey,
  shipbluWebhookExists,
  type ShipbluCallOptions,
} from "../shipping/shipblu/shipblu.client.server";
import { SHIPBLU_WEBHOOK_EVENTS } from "../shipping/shipblu/shipblu-states.lib";
import { decryptCredentials, encryptCredentials } from "./crypto.server";
import { INTEGRATIONS } from "./registry";
import {
  readShipbluSettings,
  validateShipbluKeyInput,
  validateShipbluSettingsInput,
  type ShipbluSettings,
} from "./shipblu.lib";
import {
  disconnectStoreIntegration,
  ownStoreStatus,
  summaryColumns,
  toIntegrationSummary,
  UUID_RE,
  type IntegrationResult,
  type Queryable,
  type StoreIntegrationSummary,
} from "./store-integrations.server";

/**
 * Per-store ShipBlu account (ROADMAP.md F-210), modelled on bosta.server.ts.
 * The API key and our webhook token are encrypted with the store id and
 * provider, and never logged or returned to a client.
 */

const PROVIDER = "shipblu" as const;

type ShipbluSecret = { apiKey: string; webhookToken: string };

/** Everything the shipping code needs for one store. Server-only. */
export type StoreShipbluAccount = ShipbluSecret & {
  integrationId: string;
  storeId: string;
  sellerId: string;
  settings: ShipbluSettings;
};

/** What the dashboard shows: no key, no token. */
export type ShipbluOverview = { summary: StoreIntegrationSummary; settings: ShipbluSettings };

export type SaveShipbluKeyError =
  | "not_found"
  | "store_read_only"
  | "not_available"
  | "invalid_key"
  | "key_required"
  | "key_rejected"
  | "shipblu_unreachable";

/** The header ShipBlu sends back to us; it doesn't sign its messages. */
export const SHIPBLU_TOKEN_HEADER = "X-ShipBlu-Token";

function webhookUrl(integrationId: string): string | null {
  const root = process.env.BACKEND_API_URL?.trim().replace(/\/+$/, "");
  return root && /^https:\/\//i.test(root) ? `${root}/api/webhooks/shipblu/${integrationId}` : null;
}

const ownRow = (storeId: string, sellerId: string) =>
  and(eq(storeIntegrations.storeId, storeId), eq(storeIntegrations.sellerId, sellerId), eq(storeIntegrations.provider, PROVIDER));

const accountColumns = {
  integrationId: storeIntegrations.id,
  storeId: storeIntegrations.storeId,
  sellerId: storeIntegrations.sellerId,
  config: storeIntegrations.config,
  secret: storeIntegrations.credentialsEncrypted,
};

function toAccount(row: { integrationId: string; storeId: string; sellerId: string; config: unknown; secret: string | null }): StoreShipbluAccount | null {
  if (!row.secret) return null;
  try {
    const { apiKey, webhookToken } = decryptCredentials<ShipbluSecret>(row.secret, { storeId: row.storeId, provider: PROVIDER });
    if (typeof apiKey !== "string" || !apiKey || typeof webhookToken !== "string" || !webhookToken) return null;
    return {
      integrationId: row.integrationId,
      storeId: row.storeId,
      sellerId: row.sellerId,
      apiKey,
      webhookToken,
      settings: readShipbluSettings(row.config),
    };
  } catch {
    return null;
  }
}

async function savedAccount(q: Queryable, storeId: string, sellerId: string): Promise<StoreShipbluAccount | null> {
  const [row] = await q.select(accountColumns).from(storeIntegrations).where(ownRow(storeId, sellerId)).limit(1);
  return row ? toAccount(row) : null;
}

/**
 * Status messages by themselves: a webhook on the seller's ShipBlu account,
 * made once. Without one (no public address, or ShipBlu refused) the sync
 * still brings every status, only later. Never throws.
 */
async function ensureWebhook(account: StoreShipbluAccount, options: ShipbluCallOptions): Promise<void> {
  try {
    const { webhookId } = account.settings;
    if (webhookId && (await shipbluWebhookExists(account.apiKey, webhookId, options))) return;
    const endpoint = webhookUrl(account.integrationId);
    if (!endpoint) return;
    const made = await createShipbluWebhook(
      account.apiKey,
      { endpoint, events: SHIPBLU_WEBHOOK_EVENTS, headers: { [SHIPBLU_TOKEN_HEADER]: account.webhookToken } },
      options,
    );
    if (!made.ok) return;
    await db
      .update(storeIntegrations)
      .set({ config: sql`coalesce(${storeIntegrations.config}, '{}'::jsonb) || ${JSON.stringify({ webhookId: made.data })}::jsonb` })
      .where(eq(storeIntegrations.id, account.integrationId));
  } catch (error) {
    console.error("[shipblu] webhook not made", (error as Error)?.name);
  }
}

/**
 * Checks the key at ShipBlu and only then saves it. An empty key re-checks the
 * saved one. The webhook token is kept when the key is replaced, so shipments
 * already there keep reporting back.
 */
export async function saveShipbluKey(
  sellerId: string,
  actorId: string,
  storeId: string,
  rawKey: unknown,
  options: ShipbluCallOptions = {},
): Promise<IntegrationResult<ShipbluOverview, SaveShipbluKeyError> & { message?: string }> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  if (INTEGRATIONS[PROVIDER].availability !== "available") return { success: false, error: "not_available" };
  const input = validateShipbluKeyInput(rawKey);
  if (!input.success) return { success: false, error: input.error };
  const store = await ownStoreStatus(db, sellerId, storeId);
  if (!store) return { success: false, error: "not_found" };
  if (store.status !== "active") return { success: false, error: "store_read_only" };

  const saved = await savedAccount(db, storeId, sellerId);
  const apiKey = input.apiKey || saved?.apiKey;
  if (!apiKey) return { success: false, error: "key_required" };
  // Checked outside the transaction: a slow ShipBlu must not hold the store row.
  const check = await checkShipbluKey(apiKey, options);
  if (!check.ok) {
    const refused = check.error.reason === "key_rejected" || check.error.reason === "rejected";
    if (refused && saved && apiKey === saved.apiKey) await recordShipbluResult(saved.integrationId, { ok: false, error: check.error.message });
    return { success: false, error: refused ? "key_rejected" : "shipblu_unreachable", message: check.error.message };
  }

  const stored = await db.transaction(async (tx) => {
    const locked = await ownStoreStatus(tx, sellerId, storeId, true);
    if (!locked) return { success: false, error: "not_found" } as const;
    if (locked.status !== "active") return { success: false, error: "store_read_only" } as const;

    const current = await savedAccount(tx, storeId, sellerId);
    const secret: ShipbluSecret = { apiKey, webhookToken: current?.webhookToken ?? randomBytes(32).toString("base64url") };
    const values = {
      status: "connected",
      config: { ...(current?.settings ?? readShipbluSettings(null)), keyHint: apiKey.slice(-4) } satisfies ShipbluSettings,
      credentialsEncrypted: encryptCredentials(secret, { storeId, provider: PROVIDER }),
      connectedBy: actorId,
      connectedAt: sql`now()`,
      lastSyncedAt: sql`now()`,
      lastError: null,
    };
    await tx
      .insert(storeIntegrations)
      .values({ storeId, sellerId, provider: PROVIDER, ...values })
      .onConflictDoUpdate({
        target: [storeIntegrations.storeId, storeIntegrations.provider],
        set: { ...values, updatedAt: sql`now()` },
      });
    return { success: true, account: await savedAccount(tx, storeId, sellerId) } as const;
  });
  if (!stored.success) return stored;
  if (stored.account) await ensureWebhook(stored.account, options);

  const overview = await getShipbluOverview(sellerId, storeId);
  return overview ? { success: true, data: overview } : { success: false, error: "not_found" };
}

export async function saveShipbluSettings(
  sellerId: string,
  storeId: string,
  rawInput: unknown,
): Promise<IntegrationResult<ShipbluOverview, "not_found" | "store_read_only" | "not_connected" | "invalid_settings">> {
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  const input = validateShipbluSettingsInput(rawInput);
  if (!input.success) return { success: false, error: input.error };
  return db.transaction(async (tx) => {
    const locked = await ownStoreStatus(tx, sellerId, storeId, true);
    if (!locked) return { success: false, error: "not_found" } as const;
    if (locked.status !== "active") return { success: false, error: "store_read_only" } as const;
    const [row] = await tx
      .update(storeIntegrations)
      .set({
        config: sql`coalesce(${storeIntegrations.config}, '{}'::jsonb) || ${JSON.stringify(input.data)}::jsonb`,
        updatedAt: sql`now()`,
      })
      .where(ownRow(storeId, sellerId))
      .returning(summaryColumns);
    if (!row) return { success: false, error: "not_connected" } as const;
    return { success: true, data: { summary: toIntegrationSummary(PROVIDER, row), settings: readShipbluSettings(row.config) } } as const;
  });
}

/** The store's ShipBlu status and settings for the dashboard, or null when not connected. */
export async function getShipbluOverview(sellerId: string, storeId: string): Promise<ShipbluOverview | null> {
  if (!UUID_RE.test(storeId) || !(await ownStoreStatus(db, sellerId, storeId))) return null;
  const [row] = await db.select(summaryColumns).from(storeIntegrations).where(ownRow(storeId, sellerId)).limit(1);
  return row ? { summary: toIntegrationSummary(PROVIDER, row), settings: readShipbluSettings(row.config) } : null;
}

/** Disconnects, and takes our webhook off the seller's ShipBlu account first. */
export async function disconnectShipblu(sellerId: string, storeId: string, options: ShipbluCallOptions = {}) {
  const account = UUID_RE.test(storeId) ? await savedAccount(db, storeId, sellerId) : null;
  const result = await disconnectStoreIntegration(sellerId, storeId, PROVIDER);
  if (result.success && account?.settings.webhookId) {
    await deleteShipbluWebhook(account.apiKey, account.settings.webhookId, options);
  }
  return result;
}

/** The store's decrypted account, or null when ShipBlu isn't connected or the store isn't active. Server-only. */
export async function getStoreShipbluAccount(storeId: string): Promise<StoreShipbluAccount | null> {
  if (!UUID_RE.test(storeId) || INTEGRATIONS[PROVIDER].availability !== "available") return null;
  const [row] = await db
    .select(accountColumns)
    .from(storeIntegrations)
    .innerJoin(stores, eq(stores.id, storeIntegrations.storeId))
    .where(
      and(
        eq(storeIntegrations.storeId, storeId),
        eq(storeIntegrations.provider, PROVIDER),
        sql`${storeIntegrations.status} <> 'disconnected'`,
        eq(stores.sellerId, storeIntegrations.sellerId),
        eq(stores.status, "active"),
        sql`${stores.deletedAt} IS NULL`,
      ),
    )
    .limit(1);
  return row ? toAccount(row) : null;
}

/** The account behind a webhook address. Works for a paused store too, so shipments keep updating. */
export async function getShipbluAccountByIntegrationId(integrationId: string): Promise<StoreShipbluAccount | null> {
  if (!UUID_RE.test(integrationId)) return null;
  const [row] = await db
    .select(accountColumns)
    .from(storeIntegrations)
    .innerJoin(stores, eq(stores.id, storeIntegrations.storeId))
    .where(
      and(
        eq(storeIntegrations.id, integrationId),
        eq(storeIntegrations.provider, PROVIDER),
        eq(stores.sellerId, storeIntegrations.sellerId),
        sql`${stores.deletedAt} IS NULL`,
      ),
    )
    .limit(1);
  return row ? toAccount(row) : null;
}

/** Whether the account itself works; one order's error doesn't belong here. Never throws. */
export async function recordShipbluResult(integrationId: string, result: { ok: true } | { ok: false; error: string }): Promise<void> {
  try {
    await db
      .update(storeIntegrations)
      .set(
        result.ok
          ? { status: "connected", lastError: null, lastSyncedAt: sql`now()`, updatedAt: sql`now()` }
          : { status: "error", lastError: redactShipbluKey(result.error), updatedAt: sql`now()` },
      )
      .where(and(eq(storeIntegrations.id, integrationId), eq(storeIntegrations.provider, PROVIDER)));
  } catch {
    // Bookkeeping must never break the caller.
  }
}
