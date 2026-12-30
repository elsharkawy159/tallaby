/**
 * Create, list and revoke the API keys of one store (ROADMAP.md F-17a). Server
 * only, never cached. Every query is scoped by the seller and the store in SQL
 * (CLAUDE.md rule 5); `userId` is the signed-in user who does it. Keys are
 * checked on each request by `resolveAgentActor`, so a revoked key, a blocked
 * seller or a deleted store stops at once.
 */
import { randomUUID } from "node:crypto";
import { agentGrants, agentTokens, and, count, db, desc, eq, isNull, oauthClients, or, sql, stores, storeWebhooks } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import {
  API_KEY_SCOPES,
  API_KEYS_CLIENT_ID,
  type ApiKeySummary,
  createApiKeySchema,
  type CreateApiKeyInput,
  MAX_API_KEYS_PER_STORE,
} from "./api-keys.lib";
import { sellerPlanAllows } from "../billing/plan-access.server";
import { agentTokenPepper, isUuid } from "./oauth.server";
import { generateToken, hashToken } from "./tokens.lib";

export type StoreOwner = { sellerId: string; storeId: string };

export type CreateApiKeyResult =
  /** `token` is shown once: only its hash is stored. */
  | { success: true; data: { key: ApiKeySummary; token: string } }
  | { success: false; error: "invalid_input" | "store_not_found" | "limit_reached" | "plan_required" };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const toIso = (value: string) => new Date(value).toISOString();

function summary(
  row: { id: string; name: string; scopes: string[]; createdAt: string; expiresAt: string | null; lastUsedAt: string | null },
  now: Date,
): ApiKeySummary {
  return {
    id: row.id,
    name: row.name,
    scopes: API_KEY_SCOPES.filter((scope) => row.scopes.includes(scope)),
    createdAt: toIso(row.createdAt),
    expiresAt: row.expiresAt ? toIso(row.expiresAt) : null,
    expired: row.expiresAt !== null && new Date(row.expiresAt).getTime() <= now.getTime(),
    lastUsedAt: row.lastUsedAt ? toIso(row.lastUsedAt) : null,
  };
}

/** The live (not revoked) keys of this seller's store. */
const keysOf = ({ sellerId, storeId }: StoreOwner) =>
  and(
    eq(agentGrants.sellerId, sellerId),
    eq(agentGrants.allStores, false),
    sql`${agentGrants.storeIds} = ARRAY[${storeId}]::uuid[]`,
    isNull(agentGrants.revokedAt),
    eq(oauthClients.kind, "pat"),
    eq(agentTokens.kind, "pat"),
    isNull(agentTokens.revokedAt),
  );

/** The `pat` client row, made on first use. */
async function apiKeysClientId(tx: Tx): Promise<string> {
  await tx.insert(oauthClients).values({ clientId: API_KEYS_CLIENT_ID, kind: "pat", name: "API keys", redirectUris: [] }).onConflictDoNothing();
  const [row] = await tx.select({ id: oauthClients.id }).from(oauthClients).where(eq(oauthClients.clientId, API_KEYS_CLIENT_ID)).limit(1);
  return row!.id;
}

/** A new key for one store, on a plan with the store API (F-204). At most 10 active keys (not revoked, not expired) per store. */
export async function createApiKey(owner: StoreOwner & { userId: string }, rawInput: CreateApiKeyInput, now = new Date()): Promise<CreateApiKeyResult> {
  const parsed = createApiKeySchema.safeParse(rawInput);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { name, scopes } = parsed.data;
  const expiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;
  if (expiresAt && expiresAt.getTime() <= now.getTime()) return { success: false, error: "invalid_input" };
  if (!isUuid(owner.sellerId) || !isUuid(owner.storeId) || !isUuid(owner.userId)) return { success: false, error: "store_not_found" };

  const token = generateToken("pat");
  return db.transaction(async (tx): Promise<CreateApiKeyResult> => {
    // One at a time per store, so two clicks can't pass the limit together.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`api_keys:${owner.storeId}`}, 0))`);
    const [store] = await tx
      .select({ id: stores.id })
      .from(stores)
      .where(and(eq(stores.id, owner.storeId), eq(stores.sellerId, owner.sellerId), isNull(stores.deletedAt)))
      .limit(1);
    if (!store) return { success: false, error: "store_not_found" };
    if (!(await sellerPlanAllows(tx, owner.sellerId, "developerApi"))) return { success: false, error: "plan_required" };

    const [active] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(agentTokens)
      .innerJoin(agentGrants, eq(agentGrants.id, agentTokens.grantId))
      .innerJoin(oauthClients, eq(oauthClients.id, agentGrants.clientId))
      .where(and(keysOf(owner), or(isNull(agentTokens.expiresAt), sql`${agentTokens.expiresAt} > ${now.toISOString()}::timestamptz`)));
    if ((active?.n ?? 0) >= MAX_API_KEYS_PER_STORE) return { success: false, error: "limit_reached" };

    const [grant] = await tx
      .insert(agentGrants)
      .values({
        sellerId: owner.sellerId,
        userId: owner.userId,
        clientId: await apiKeysClientId(tx),
        clientLabel: name,
        allStores: false,
        storeIds: [owner.storeId],
        scopes,
      })
      .returning({ id: agentGrants.id, createdAt: agentGrants.createdAt });
    await tx.insert(agentTokens).values({
      grantId: grant!.id,
      kind: "pat",
      tokenHash: hashToken(token, agentTokenPepper()),
      familyId: randomUUID(),
      name,
      expiresAt: expiresAt?.toISOString() ?? null,
    });
    const key = summary({ id: grant!.id, name, scopes, createdAt: grant!.createdAt, expiresAt: expiresAt?.toISOString() ?? null, lastUsedAt: null }, now);
    return { success: true, data: { key, token } };
  });
}

/** The store's keys, newest first, expired ones included (marked), revoked ones not. Never a token. */
export async function listApiKeys(owner: StoreOwner, now = new Date()): Promise<ApiKeySummary[]> {
  if (!isUuid(owner.sellerId) || !isUuid(owner.storeId)) return [];
  const rows = await db
    .select({
      id: agentGrants.id,
      name: agentGrants.clientLabel,
      scopes: agentGrants.scopes,
      createdAt: agentGrants.createdAt,
      expiresAt: agentTokens.expiresAt,
      lastUsedAt: agentTokens.lastUsedAt,
    })
    .from(agentTokens)
    .innerJoin(agentGrants, eq(agentGrants.id, agentTokens.grantId))
    .innerJoin(oauthClients, eq(oauthClients.id, agentGrants.clientId))
    .where(keysOf(owner))
    .orderBy(desc(agentGrants.createdAt))
    .limit(100);
  return rows.map((row) => summary(row, now));
}

/**
 * Revokes one key of this store for good. `success: false` when it isn't a live
 * key of this seller's store. The webhooks made with the key go off with it (a
 * trigger of 0198, whatever revokes the grant): a leaked key must not keep
 * reading orders through one. `webhooksOff` says how many.
 */
export async function revokeApiKey(owner: StoreOwner, keyId: string, now = new Date()): Promise<{ success: true; webhooksOff: number } | { success: false }> {
  if (!isUuid(owner.sellerId) || !isUuid(owner.storeId) || !isUuid(keyId)) return { success: false };
  const at = now.toISOString();
  const revoked = await db.transaction(async (tx) => {
    const [key] = await tx
      .select({ grantId: agentGrants.id })
      .from(agentTokens)
      .innerJoin(agentGrants, eq(agentGrants.id, agentTokens.grantId))
      .innerJoin(oauthClients, eq(oauthClients.id, agentGrants.clientId))
      .where(and(keysOf(owner), eq(agentGrants.id, keyId)))
      .limit(1);
    if (!key) return false;
    await tx.update(agentGrants).set({ revokedAt: at, revokedReason: "seller" }).where(and(eq(agentGrants.id, key.grantId), eq(agentGrants.sellerId, owner.sellerId)));
    await tx.update(agentTokens).set({ revokedAt: at }).where(and(eq(agentTokens.grantId, key.grantId), isNull(agentTokens.revokedAt)));
    return true;
  });
  return revoked ? { success: true, webhooksOff: await webhooksTurnedOff(owner, keyId, at) } : { success: false };
}

async function webhooksTurnedOff({ sellerId, storeId }: StoreOwner, grantId: string, at: string): Promise<number> {
  try {
    const [row] = await db
      .select({ n: count() })
      .from(storeWebhooks)
      .where(
        and(
          eq(storeWebhooks.sellerId, sellerId),
          eq(storeWebhooks.storeId, storeId),
          eq(storeWebhooks.createdGrantId, grantId),
          eq(storeWebhooks.disabledReason, "key_stopped"),
          eq(storeWebhooks.disabledAt, at),
        ),
      );
    return row?.n ?? 0;
  } catch (error) {
    // Before 0198 there are no webhooks. The key is stopped either way.
    const code = (error as { cause?: { code?: string } } | null)?.cause?.code;
    if (code !== "42P01") logServerError("integration", "webhooks of a stopped key not counted", { grantId }, error);
    return 0;
  }
}
