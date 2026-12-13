import { parseSubscriberFilter, parseSubscriberPage, SUBSCRIBERS_PAGE_SIZE } from "@workspace/lib/store-forms/subscribers";
import { listStoreSubscribers } from "@workspace/lib/store-forms/subscribers/server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { SubscribersView } from "./subscribers.client";

/**
 * Marketing › Subscribers (ROADMAP.md F-16d): newsletter sign-ups of the store
 * in the address (`/stores/<id>/subscribers`, F-145d), already checked by the
 * page as the session seller's own. Read fresh on every request (personal data).
 */
export async function SubscribersData(props: {
  storeId: string;
  query: string | null;
  status: string | null;
  page: string | null;
}) {
  const [seller, { stores }] = await Promise.all([requireSeller(), getSellerStores()]);
  // Only one of the seller's own stores (the page checked it; this list is the seller's).
  const store = stores.find((s) => s.id === props.storeId) ?? null;
  const status = parseSubscriberFilter(props.status);
  const page = parseSubscriberPage(props.page);
  const query = (props.query ?? "").trim().slice(0, 100);

  const result = store
    ? await listStoreSubscribers(seller.sellerId, store.id, { status, query, page })
    : null;

  return (
    <>
      <SubscribersView
        key={`${store?.id ?? "none"}|${status}|${query}|${page}`}
        storeId={store?.id ?? null}
        status={status}
        query={query}
        page={page}
        pageSize={SUBSCRIBERS_PAGE_SIZE}
        result={result}
      />
    </>
  );
}
