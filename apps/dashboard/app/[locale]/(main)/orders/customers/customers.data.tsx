import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import {
  CUSTOMER_PAGE_SIZE_COOKIE,
  normalizeCustomerTags,
  parseCustomersListFilters,
  type CustomersListFilters,
} from "@workspace/lib/customers";
import { listStoreCustomerNotes, listStoreCustomersPage } from "@workspace/lib/customers/server";
import { blockedPhoneCustomerKey } from "@workspace/lib/stores/blocked-phones";
import { listMutedCustomers } from "@workspace/lib/order-messages/server";
import { listStoreBlockedPhones } from "@workspace/lib/stores/blocked-phones/server";
import { PageHeader } from "@/components/seller-ui";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { requireOrdersStoreAccess } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { getLiveStoreUrl } from "@/lib/stores/store-link.server";
import { CustomersView } from "./customers.client";

/**
 * Customers (ROADMAP.md F-01b, F-43e): one page of the customers of a store the
 * session's seller owns: the store in the address (F-145d; stores are separate,
 * owner 2026-11-29; an old `?store=` link is ignored). Read fresh on every
 * request (personal data).
 */
export async function CustomersData({
  storeId,
  searchParams,
}: {
  /** Already checked against the session's seller (loadStorePageAccess). */
  storeId: string;
  searchParams: Partial<Record<keyof CustomersListFilters, string | string[] | undefined>>;
}) {
  // The owner, or staff whose role has customers.view (F-09d); `seller` is the owner's account.
  const [access, t, cookieStore] = await Promise.all([
    requireOrdersStoreAccess(storeId, "customers.view"),
    getTranslations("customers"),
    cookies(),
  ]);
  const { seller } = access;
  // getSellerStores returns only this seller's stores; staff get only the shared store.
  const { stores } = access.actor.kind === "owner" ? await getSellerStores() : { stores: [access.store] };
  const store = stores.find((s) => s.id === storeId) ?? null;
  const parsed = parseCustomersListFilters(searchParams, cookieStore.get(CUSTOMER_PAGE_SIZE_COOKIE)?.value);

  const money = store ? (await loadStoreMoney(seller.sellerId))[store.id] : undefined;
  const [blocked, allNotes, muted] = store
    ? await Promise.all([
        listStoreBlockedPhones(store.id),
        listStoreCustomerNotes(seller.sellerId, store.id),
        listMutedCustomers(seller.sellerId, store.id),
      ])
    : [[], new Map(), []];
  const allTags = normalizeCustomerTags([...allNotes.values()].flatMap((n) => n.tags));
  // A tag that no longer exists (old link) is no filter, as the page always treated it.
  const tag = allTags.find((x) => x.toLowerCase() === parsed.tag.toLowerCase()) ?? "";
  const filters = { ...parsed, tag };

  const list = store
    ? await listStoreCustomersPage(seller.sellerId, store.id, filters)
    : { customers: [], stats: { customers: 0, repeat: 0, refused: 0 }, matched: 0, page: 1, pages: 1 };
  // No customer yet: the empty state offers the store link, only while the store is live (F-145a).
  const storeUrl = store && list.stats.customers === 0 ? await getLiveStoreUrl(store.id).catch(() => null) : null;

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <CustomersView
        money={money}
        key={store?.id ?? "none"}
        customers={list.customers}
        stats={list.stats}
        matched={list.matched}
        pages={list.pages}
        filters={{ ...filters, page: list.page }}
        blockedPhones={blocked.map((b) => blockedPhoneCustomerKey(b.phone))}
        mutedKeys={muted}
        notes={Object.fromEntries(
          list.customers.flatMap((c) => {
            const note = allNotes.get(c.key);
            return note ? [[c.key, note]] : [];
          }),
        )}
        allTags={allTags}
        storeId={store?.id ?? null}
        storeUrl={storeUrl}
      />
    </>
  );
}
