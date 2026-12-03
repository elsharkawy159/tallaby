/**
 * The dashboard's "connected assistants" screen (ROADMAP.md F-29d): which
 * assistants a seller allowed, and what they did. API keys share the same
 * tables (client kind `pat`) but are listed per store by `listApiKeys`, so
 * every query here leaves them out. Server only, scoped by seller, never cached.
 * Disconnect with `revokeAgentGrant(sellerId, grantId)`.
 */
import { agentGrants, agentToolCalls, and, db, desc, eq, inArray, isNull, ne, oauthClients, sql, stores } from "@workspace/db";
import { isUuid } from "./oauth.server";
import { type AgentScope, normalizeScopes } from "./scopes.lib";

export type AgentGrantSummary = {
  id: string;
  /** The assistant's own name, e.g. "Claude" (text it chose: show it as plain text). */
  name: string;
  logoUrl: string | null;
  clientUri: string | null;
  scopes: AgentScope[];
  /** Every store of the seller, new ones included; `stores` then lists today's. */
  allStores: boolean;
  stores: { id: string; name: string }[];
  createdAt: string;
  lastUsedAt: string | null;
};

const toIso = (value: string | null) => (value ? new Date(value).toISOString() : null);

/** The seller's connected assistants (not revoked, and still holding a usable token), last used first. */
export async function listAgentGrants(sellerId: string): Promise<AgentGrantSummary[]> {
  if (!isUuid(sellerId)) return [];
  const rows = await db
    .select({
      id: agentGrants.id,
      name: agentGrants.clientLabel,
      logoUrl: oauthClients.logoUrl,
      clientUri: oauthClients.clientUri,
      scopes: agentGrants.scopes,
      allStores: agentGrants.allStores,
      storeIds: agentGrants.storeIds,
      createdAt: agentGrants.createdAt,
      lastUsedAt: agentGrants.lastUsedAt,
    })
    .from(agentGrants)
    .innerJoin(oauthClients, eq(oauthClients.id, agentGrants.clientId))
    .where(
      and(
        eq(agentGrants.sellerId, sellerId),
        isNull(agentGrants.revokedAt),
        ne(oauthClients.kind, "pat"),
        isNull(oauthClients.disabledAt),
        // An "Allow" whose code was never exchanged, or whose refresh token ran out, is not a connection.
        sql`EXISTS (
          SELECT 1 FROM agent_tokens t
          WHERE t.grant_id = ${agentGrants.id} AND t.revoked_at IS NULL AND t.used_at IS NULL AND t.expires_at > now()
        )`,
      ),
    )
    .orderBy(sql`${agentGrants.lastUsedAt} DESC NULLS LAST`, desc(agentGrants.createdAt))
    .limit(100);
  if (rows.length === 0) return [];

  const owned = await db
    .select({ id: stores.id, name: stores.name })
    .from(stores)
    .where(and(eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .orderBy(stores.createdAt);
  return rows.map(({ storeIds, ...row }) => ({
    ...row,
    scopes: normalizeScopes(row.scopes),
    stores: row.allStores ? owned : owned.filter((store) => storeIds.includes(store.id)),
    createdAt: toIso(row.createdAt)!,
    lastUsedAt: toIso(row.lastUsedAt),
  }));
}

export type AgentActivityRow = {
  id: string;
  grantId: string;
  /** The assistant's name. */
  assistant: string;
  store: { id: string; name: string } | null;
  /** The tool's name, e.g. "create_product". */
  tool: string;
  status: "ok" | "error" | "denied" | "rate_limited";
  errorCode: string | null;
  createdAt: string;
};

/** What the seller's assistants did, newest first (disconnected ones included; rows are kept 90 days). */
export async function listAgentActivity(
  sellerId: string,
  { limit = 50, grantIds }: { limit?: number; grantIds?: string[] } = {},
): Promise<AgentActivityRow[]> {
  if (!isUuid(sellerId)) return [];
  const only = grantIds?.filter(isUuid);
  if (only && only.length === 0) return [];
  const rows = await db
    .select({
      id: agentToolCalls.id,
      grantId: agentGrants.id,
      assistant: agentGrants.clientLabel,
      storeId: stores.id,
      storeName: stores.name,
      tool: agentToolCalls.tool,
      status: agentToolCalls.status,
      errorCode: agentToolCalls.errorCode,
      createdAt: agentToolCalls.createdAt,
    })
    .from(agentToolCalls)
    .innerJoin(agentGrants, and(eq(agentGrants.id, agentToolCalls.grantId), eq(agentGrants.sellerId, sellerId)))
    .innerJoin(oauthClients, eq(oauthClients.id, agentGrants.clientId))
    .leftJoin(stores, and(eq(stores.id, agentToolCalls.storeId), eq(stores.sellerId, sellerId)))
    .where(and(eq(agentToolCalls.sellerId, sellerId), ne(oauthClients.kind, "pat"), only ? inArray(agentGrants.id, only) : undefined))
    .orderBy(desc(agentToolCalls.createdAt))
    .limit(Math.min(100, Math.max(1, Math.floor(limit))));
  return rows.map(({ storeId, storeName, ...row }) => ({
    ...row,
    store: storeId && storeName ? { id: storeId, name: storeName } : null,
    status: row.status as AgentActivityRow["status"],
    createdAt: toIso(row.createdAt)!,
  }));
}
