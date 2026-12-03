import { mergeInvalidations, type CacheInvalidation } from "@workspace/cache/invalidate";
import { and, db, eq, isNull, sellers, stores } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { AGENT_ALLOWED_SELLER_STATUSES } from "../agents/actor.lib";
import type { AgentScope } from "../agents/scopes.lib";
import { isSwitchOn } from "../stores/platform-switches.server";
import { productInStore } from "../stores/store-scope.server";
import { parseStoreCurrency } from "../utils/formatPrice";
import { StoreApiError } from "./errors.lib";

/**
 * Who is calling a store service, and in which store (ROADMAP.md F-17b;
 * CLAUDE.md rule 5). The server builds it from a verified API key or assistant
 * token; no field ever comes from a request body, query or tool input. Every
 * operation still checks in SQL that the store is the seller's.
 */
export type StoreApiContext = {
  sellerId: string;
  storeId: string;
  /** The person who made the key or approved the assistant (stock history). */
  userId: string;
  scopes: readonly AgentScope[];
  /** Language of names that exist in Arabic and English. */
  locale: "ar" | "en";
  source: "api" | "mcp";
  grantId: string | null;
};

/** A write's answer. The caller broadcasts `invalidation` (the services never do). */
export type StoreApiOutcome<T> = { data: T; invalidation?: CacheInvalidation };

export type StoreApiRunOptions = {
  /**
   * Runs work that shouldn't delay the answer (Bosta, WhatsApp). Without it the
   * tasks start in the background, one after another, when the operation is done:
   * right for a server that keeps running, wrong for a serverless function.
   */
  after?: (task: () => Promise<unknown>) => void;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const canReadCustomers = (ctx: StoreApiContext) => ctx.scopes.includes("customers.read");

export function requireScope(ctx: StoreApiContext, scope: AgentScope): void {
  if (ctx.scopes.includes(scope)) return;
  throw new StoreApiError("scope_missing", `This key or assistant doesn't have the "${scope}" permission.`, { scope });
}

/** The context's store, read fresh: the seller's, not deleted, and the seller not blocked. */
export async function loadApiStore(ctx: StoreApiContext, options: { forWrite?: boolean } = {}) {
  const notFound = () => new StoreApiError("not_found", "Store not found.");
  if (!UUID_RE.test(ctx.storeId) || !UUID_RE.test(ctx.sellerId)) throw notFound();
  const [row] = await db
    .select({
      id: stores.id,
      name: stores.name,
      subdomain: stores.subdomain,
      status: stores.status,
      siteStatus: stores.siteStatus,
      description: stores.description,
      storeCategory: stores.storeCategory,
      storeCategoryAr: stores.storeCategoryAr,
      defaultLocale: stores.defaultLocale,
      contact: stores.contact,
      settings: stores.settings,
      createdAt: stores.createdAt,
      sellerStatus: sellers.status,
    })
    .from(stores)
    .innerJoin(sellers, eq(sellers.id, stores.sellerId))
    .where(and(eq(stores.id, ctx.storeId), eq(stores.sellerId, ctx.sellerId), isNull(stores.deletedAt)))
    .limit(1);
  if (!row || !AGENT_ALLOWED_SELLER_STATUSES.has(row.sellerStatus ?? "pending")) throw notFound();
  if (options.forWrite && row.status !== "active") {
    throw new StoreApiError("store_read_only", "This store is archived or suspended, so it can only be read.");
  }
  return { ...row, currency: parseStoreCurrency(row.settings).currency as string };
}

export type ApiStore = Awaited<ReturnType<typeof loadApiStore>>;

/** "This product is in the store", as the dashboard manages it (F-87c). Pass the transaction when inside one. */
export async function apiProductScope(storeId: string, q?: Parameters<typeof isSwitchOn>[1]) {
  const catalogSplit = await isSwitchOn("stores_catalog_split", q);
  return { catalogSplit, inStore: productInStore(storeId, { catalogSplit, scope: "managed" }) };
}

/** Collects what an order action does outside the database; `finish` starts the late tasks and returns the purges. */
export function collectEffects(options: StoreApiRunOptions) {
  const purges: CacheInvalidation[] = [];
  const tasks: (() => Promise<unknown>)[] = [];
  return {
    effects: {
      invalidate: (invalidation: CacheInvalidation) => void purges.push(invalidation),
      after: options.after ?? ((task: () => Promise<unknown>) => void tasks.push(task)),
    },
    finish(): CacheInvalidation | undefined {
      void (async () => {
        for (const task of tasks) {
          try {
            await task();
          } catch (error) {
            logServerError("integration", "store api background task failed", {}, error);
          }
        }
      })();
      return purges.length ? mergeInvalidations(...purges) : undefined;
    },
  };
}
