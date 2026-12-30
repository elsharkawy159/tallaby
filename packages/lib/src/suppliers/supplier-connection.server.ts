import { and, db, eq, isNull, sellerNotifications, sql, storeIntegrations, stores } from "@workspace/db";
import { decryptCredentials, encryptCredentials } from "../integrations/crypto.server";
import type { SupplierProvider } from "../integrations/registry";
import { ownStoreStatus, UUID_RE, type IntegrationResult, type Queryable } from "../integrations/store-integrations.server";
import { isSwitchOn } from "../stores/platform-switches.server";
import { parseStoreCurrency } from "../utils/formatPrice";
import { getSupplierAdapter } from "./supplier-registry.server";
import type { SupplierAdapter, SupplierCallError, SupplierResult, SupplierSecret } from "./supplier.types";

/**
 * A store's account at a supplier (ROADMAP.md F-99). The secret is encrypted
 * with the store id + provider as AAD, never selected into a summary, never
 * logged and never returned to a client. Disconnecting is the shared
 * `disconnectStoreIntegration`, which deletes the row: "connected" means the
 * row exists, `error` included.
 */

/** Who acts, and on which store. From the session, never from the client. */
export type SupplierContext = { sellerId: string; actorId: string; storeId: string };

/** Tests pass a fake supplier. */
export type SupplierDeps = { adapter?: SupplierAdapter };

export type SupplierAccount = {
  integrationId: string;
  storeId: string;
  sellerId: string;
  provider: SupplierProvider;
  status: "connected" | "error";
  secret: SupplierSecret;
  currency: string;
};

/** Failed logins in a row before the supplier isn't called any more. */
const MAX_LOGIN_FAILURES = 3;

/** The adapter to use, or null while suppliers are switched off or this one doesn't exist yet. */
export async function openSupplier(provider: SupplierProvider, deps: SupplierDeps = {}): Promise<SupplierAdapter | null> {
  const adapter = deps.adapter ?? getSupplierAdapter(provider);
  return adapter && (await isSwitchOn("supplier_apps")) ? adapter : null;
}

/** One call to a supplier. An adapter that throws counts as a supplier that is down. */
export async function callSupplier<T>(call: () => Promise<SupplierResult<T>>): Promise<SupplierResult<T>> {
  try {
    return await call();
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export async function connectSupplier(
  ctx: SupplierContext,
  provider: SupplierProvider,
  input: unknown,
  deps: SupplierDeps = {},
): Promise<IntegrationResult<{ accountName: string }, "not_found" | "store_read_only" | "not_available" | "currency" | SupplierCallError>> {
  const { sellerId, actorId, storeId } = ctx;
  if (!UUID_RE.test(storeId)) return { success: false, error: "not_found" };
  const adapter = await openSupplier(provider, deps);
  if (!adapter) return { success: false, error: "not_available" };
  const store = await ownStoreStatus(db, sellerId, storeId);
  if (!store) return { success: false, error: "not_found" };
  if (store.status !== "active") return { success: false, error: "store_read_only" };

  // Checked outside the transaction: a slow supplier must not hold the store row lock.
  const login = await callSupplier(() => adapter.connect(input));
  if (!login.ok) return { success: false, error: login.error };
  const { secret, accountId, accountName, currency } = login.data;

  return db.transaction(async (tx) => {
    const locked = await ownStoreStatus(tx, sellerId, storeId, true);
    if (!locked) return { success: false, error: "not_found" } as const;
    if (locked.status !== "active") return { success: false, error: "store_read_only" } as const;
    const [row] = await tx.select({ settings: stores.settings }).from(stores).where(eq(stores.id, storeId));
    if (parseStoreCurrency(row?.settings).currency !== currency) return { success: false, error: "currency" } as const;

    const saved = {
      status: "connected",
      config: { accountName: accountName.slice(0, 200), currency },
      credentialsEncrypted: encryptCredentials(secret, { storeId, provider }),
      externalAccountId: accountId.slice(0, 200),
      lastError: null,
      connectedBy: actorId,
      connectedAt: sql`now()`,
    };
    await tx
      .insert(storeIntegrations)
      .values({ storeId, sellerId, provider, ...saved })
      .onConflictDoUpdate({ target: [storeIntegrations.storeId, storeIntegrations.provider], set: { ...saved, updatedAt: sql`now()` } });
    return { success: true, data: { accountName: saved.config.accountName } } as const;
  });
}

/** The store's account with its secret, or null when it isn't connected or isn't this seller's. Server-only. */
export async function getSupplierAccount(
  sellerId: string,
  storeId: string,
  provider: SupplierProvider,
  q: Queryable = db,
): Promise<SupplierAccount | null> {
  if (!UUID_RE.test(storeId)) return null;
  const [row] = await q
    .select({
      id: storeIntegrations.id,
      status: storeIntegrations.status,
      config: storeIntegrations.config,
      secret: storeIntegrations.credentialsEncrypted,
    })
    .from(storeIntegrations)
    .innerJoin(stores, eq(stores.id, storeIntegrations.storeId))
    .where(
      and(
        eq(storeIntegrations.storeId, storeId),
        eq(storeIntegrations.sellerId, sellerId),
        eq(storeIntegrations.provider, provider),
        eq(stores.sellerId, sellerId),
        isNull(stores.deletedAt),
      ),
    )
    .limit(1);
  if (!row?.secret || (row.status !== "connected" && row.status !== "error")) return null;
  const { currency } = (row.config ?? {}) as { currency?: unknown };
  if (typeof currency !== "string") return null;
  try {
    const secret = decryptCredentials<SupplierSecret>(row.secret, { storeId, provider });
    return { integrationId: row.id, storeId, sellerId, provider, status: row.status, secret, currency };
  } catch {
    return null;
  }
}

/**
 * Keeps count of failed logins. After three in a row the account is marked
 * `error`, the seller is told once, and nobody calls the supplier until they
 * sign in again, so a changed password never locks them out over there.
 */
export async function recordSupplierCall(account: SupplierAccount, result: "ok" | SupplierCallError): Promise<{ stopped: boolean }> {
  if (result === "ok") {
    await db
      .update(storeIntegrations)
      .set({ config: sql`${storeIntegrations.config} - 'loginFailures'` })
      .where(and(eq(storeIntegrations.id, account.integrationId), sql`${storeIntegrations.config} ? 'loginFailures'`, eq(storeIntegrations.status, "connected")));
    return { stopped: false };
  }
  if (result !== "invalid_login") return { stopped: false };

  // Counted in the database, so two failures at once both count.
  const failures = sql`coalesce((${storeIntegrations.config}->>'loginFailures')::int, 0) + 1`;
  const [row] = await db
    .update(storeIntegrations)
    .set({
      config: sql`jsonb_set(${storeIntegrations.config}, '{loginFailures}', to_jsonb(${failures}))`,
      status: sql`case when ${failures} >= ${MAX_LOGIN_FAILURES} then 'error' else ${storeIntegrations.status} end`,
      lastError: "invalid_login",
      updatedAt: sql`now()`,
    })
    .where(eq(storeIntegrations.id, account.integrationId))
    .returning({ status: storeIntegrations.status, connectedAt: storeIntegrations.connectedAt });
  if (row?.status !== "error") return { stopped: !row };

  await db
    .insert(sellerNotifications)
    .values({
      sellerId: account.sellerId,
      storeId: account.storeId,
      type: "supplier_disconnected",
      data: { provider: account.provider },
      dedupeKey: `supplier_disconnected:${account.integrationId}:${row.connectedAt}`,
    })
    .onConflictDoNothing();
  return { stopped: true };
}
