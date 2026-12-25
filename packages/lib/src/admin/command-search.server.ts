/**
 * Admin search (Ctrl K, ROADMAP.md F-156d): stores and orders. Sellers come from
 * `searchSellersForAdmin`. Read fresh, never cached; callers check the admin.
 */
import { db, sql } from "@workspace/db";
import { customDomainPublicHostRawSql } from "../storefront/custom-domains.server";
import type { Queryable } from "./guard.server";
import { SELLER_SEARCH_LIMIT, containsPattern, orderNumberTerm, phoneSearchDigits, sellerSearchTerms } from "./seller-search.lib";

export type StoreSearchResult = { id: string; name: string; subdomain: string; customDomain: string | null };
export type OrderSearchResult = { id: string; orderNumber: string; status: string; storeName: string | null; createdAt: string | null };

/** Stores by name, subdomain, custom domain, or their or their seller's phone or email. Exact matches first. */
export async function searchStoresForAdmin(query: unknown, q: Queryable = db): Promise<StoreSearchResult[]> {
  const terms = sellerSearchTerms(query);
  if (!terms) return [];
  const text = containsPattern(terms.text);
  const sub = terms.subdomain ?? terms.host;
  const phone = phoneSearchDigits(terms.text);
  const rows = await q.execute<{ id: string; name: string; subdomain: string; custom_domain: string | null }>(sql`
    SELECT st.id, st.name, st.subdomain,
      (SELECT ${customDomainPublicHostRawSql("d")} FROM seller_custom_domains d WHERE d.store_id = st.id AND d.status = 'active' LIMIT 1) AS custom_domain
    FROM stores st
    LEFT JOIN sellers s ON s.id = st.seller_id
    LEFT JOIN users u ON u.id = st.seller_id
    WHERE st.deleted_at IS NULL AND (
      st.name ILIKE ${text}
      OR st.subdomain ILIKE ${containsPattern(sub)}
      OR u.email ILIKE ${text}
      OR EXISTS (SELECT 1 FROM seller_custom_domains d WHERE d.store_id = st.id AND d.domain ILIKE ${containsPattern(terms.host)})
      ${phone
        ? sql`OR concat_ws(' ', regexp_replace(st.contact->>'phone', '[^0-9]', '', 'g'),
            regexp_replace(st.contact->>'whatsapp', '[^0-9]', '', 'g'), regexp_replace(s.support_phone, '[^0-9]', '', 'g'),
            regexp_replace(u.phone, '[^0-9]', '', 'g')) LIKE ${containsPattern(phone)}`
        : sql``}
    )
    ORDER BY
      (lower(st.name) = lower(${terms.text}) OR lower(st.subdomain) = ${sub}
        OR EXISTS (SELECT 1 FROM seller_custom_domains d WHERE d.store_id = st.id AND lower(d.domain) = ${terms.host})) DESC,
      st.created_at DESC, st.id
    LIMIT ${SELLER_SEARCH_LIMIT}
  `);
  return rows.map((row) => ({ id: row.id, name: row.name, subdomain: row.subdomain, customDomain: row.custom_domain }));
}

/** Orders by number. The exact number comes first, then the newest. */
export async function searchOrdersForAdmin(query: unknown, q: Queryable = db): Promise<OrderSearchResult[]> {
  const term = orderNumberTerm(query);
  if (!term) return [];
  const rows = await q.execute<{ id: string; order_number: string; status: string; store_name: string | null; created_at: string | null }>(sql`
    SELECT o.id, o.order_number, o.status::text AS status, st.name AS store_name, o.created_at
    FROM orders o
    LEFT JOIN stores st ON st.id = o.store_id
    WHERE o.order_number ILIKE ${containsPattern(term)}
    ORDER BY (lower(o.order_number) = lower(${term})) DESC, o.created_at DESC NULLS LAST, o.id
    LIMIT ${SELLER_SEARCH_LIMIT}
  `);
  return rows.map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    storeName: row.store_name,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  }));
}
