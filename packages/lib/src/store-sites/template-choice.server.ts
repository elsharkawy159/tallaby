/**
 * Has this store a chosen template? A store cannot go live without one.
 *
 * A new store starts with Tallaby Classic chosen (owner, 2026-12-04):
 * stores/starter-site.server.ts writes a `template_installs` row with it, as
 * "Use template" (applyStoreTemplate) does, and an install that was not undone
 * is the choice. A store seeded before that day has Classic in its drafts with
 * no row, and still needs a pick. A store that was ever published
 * (`first_published_at`, or `site_status` published/unpublished) counts as
 * chosen, so stores that are already live are unaffected.
 *
 * Internal: the caller must already have checked that the store belongs to
 * the session's seller. Server-only.
 */
import { eq, sql, stores, templateInstalls, type db } from "@workspace/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Queryable = Tx | typeof db;

export async function storeTemplateChosen(q: Queryable, storeId: string): Promise<boolean> {
  // The subquery names its tables itself: a one-table select renders Drizzle
  // columns unqualified, so `${templateInstalls.storeId} = ${stores.id}` came
  // out as "store_id" = "id" (both template_installs) and was never true.
  const [row] = await q
    .select({
      chosen: sql<boolean>`(${stores.firstPublishedAt} IS NOT NULL
        OR ${stores.siteStatus} IN ('published', 'unpublished')
        OR EXISTS (SELECT 1 FROM ${templateInstalls} ti WHERE ti.store_id = "stores"."id" AND ti.undone_at IS NULL))`,
    })
    .from(stores)
    .where(eq(stores.id, storeId))
    .limit(1);
  return Boolean(row?.chosen);
}
