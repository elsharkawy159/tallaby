/**
 * Admin › Seller notifications, "One seller": the seller search (ROADMAP.md
 * F-102d). Matches the business or display name, the owner's name, email
 * or phone, a store's name or `<sub>.tallaby.com` subdomain (any store not
 * deleted) and a custom domain (any status). Exact name, subdomain and domain matches come
 * first. Read fresh, never cached. Callers already checked the admin session;
 * the send itself (`sendSellerMessageByAdmin`) re-checks the admin.
 */
import { db, sql } from "@workspace/db";
import {
  SELLER_SEARCH_LIMIT,
  containsPattern,
  phoneSearchDigits,
  sellerSearchTerms,
  type SellerSearchResult,
  type SellerSearchStore,
} from "./seller-search.lib";
import type { Queryable } from "./guard.server";

type Row = {
  id: string;
  business_name: string | null;
  owner_name: string | null;
  owner_email: string | null;
  suspended: boolean;
  stores: SellerSearchStore[] | null;
  domains: string[] | null;
};

function rowsOf<T>(result: unknown): T[] {
  return Array.isArray(result) ? (result as T[]) : ((result as { rows?: T[] }).rows ?? []);
}

export async function searchSellersForAdmin(query: unknown, q: Queryable = db): Promise<SellerSearchResult[]> {
  const terms = sellerSearchTerms(query);
  if (!terms) return [];
  const text = containsPattern(terms.text);
  const host = containsPattern(terms.host);
  const sub = containsPattern(terms.subdomain ?? terms.host);
  const phone = phoneSearchDigits(terms.text);

  const result = await q.execute(sql`
    SELECT s.id, s.business_name, u.full_name AS owner_name, u.email AS owner_email,
      (s.status = 'suspended' OR coalesce(u.is_suspended, false)) AS suspended,
      (SELECT json_agg(json_build_object('name', x.name, 'subdomain', x.subdomain))
        FROM (SELECT st.name, st.subdomain FROM stores st
          WHERE st.seller_id = s.id AND st.deleted_at IS NULL
          ORDER BY st.created_at LIMIT 3) x) AS stores,
      (SELECT json_agg(x.domain)
        FROM (SELECT d.domain FROM seller_custom_domains d
          WHERE d.seller_id = s.id
          ORDER BY (d.status = 'active') DESC, d.created_at LIMIT 3) x) AS domains
    FROM sellers s
    LEFT JOIN users u ON u.id = s.id
    WHERE s.business_name ILIKE ${text}
      OR s.display_name ILIKE ${text}
      OR u.full_name ILIKE ${text}
      OR u.email ILIKE ${text}
      OR EXISTS (SELECT 1 FROM stores st WHERE st.seller_id = s.id AND st.deleted_at IS NULL
        AND (st.name ILIKE ${text} OR st.subdomain ILIKE ${sub}))
      OR EXISTS (SELECT 1 FROM seller_custom_domains d WHERE d.seller_id = s.id AND d.domain ILIKE ${host})
      ${phone
        ? sql`OR concat_ws(' ', regexp_replace(s.support_phone, '[^0-9]', '', 'g'), regexp_replace(u.phone, '[^0-9]', '', 'g')) LIKE ${containsPattern(phone)}`
        : sql``}
    ORDER BY
      (lower(s.business_name) = lower(${terms.text})
        OR EXISTS (SELECT 1 FROM stores st WHERE st.seller_id = s.id AND st.deleted_at IS NULL
          AND (lower(st.subdomain) = ${terms.subdomain ?? terms.host} OR lower(st.name) = lower(${terms.text})))
        OR EXISTS (SELECT 1 FROM seller_custom_domains d WHERE d.seller_id = s.id AND lower(d.domain) = ${terms.host})
      ) DESC,
      s.created_at DESC, s.id
    LIMIT ${SELLER_SEARCH_LIMIT}
  `);

  return rowsOf<Row>(result).map((row) => ({
    id: row.id,
    businessName: row.business_name,
    ownerName: row.owner_name,
    ownerEmail: row.owner_email,
    suspended: row.suspended === true,
    stores: row.stores ?? [],
    domains: row.domains ?? [],
  }));
}
