import { and, db, eq, inArray, isNull, ne, sellerCustomDomains, stores } from "@workspace/db";
import { storeUrl } from "@workspace/lib/storefront";
import { customDomainPublicHostSql } from "@workspace/lib/storefront/server";

/**
 * Each store's own address (`https://…`, its active custom domain or else its
 * subdomain) by store id. Deleted and archived stores are left out.
 */
export async function loadStoreOrigins(storeIds: (string | null)[]): Promise<Map<string, string>> {
  const ids = [...new Set(storeIds.filter((id): id is string => Boolean(id)))];
  if (!ids.length) return new Map();

  const rows = await db
    .select({ id: stores.id, subdomain: stores.subdomain, domain: customDomainPublicHostSql() })
    .from(stores)
    .leftJoin(
      sellerCustomDomains,
      and(eq(sellerCustomDomains.storeId, stores.id), eq(sellerCustomDomains.status, "active")),
    )
    .where(and(inArray(stores.id, ids), isNull(stores.deletedAt), ne(stores.status, "archived")));
  return new Map(rows.map((row) => [row.id, storeUrl(row.subdomain, row.domain ?? null)]));
}
