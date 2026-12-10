import { parseSubscriberFilter, parseSubscriberPage, SUBSCRIBERS_PAGE_SIZE } from "@workspace/lib/store-forms/subscribers";
import { listStoreSubscribers } from "@workspace/lib/store-forms/subscribers/server";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { SubscribersView } from "./subscribers.client";

/**
 * Marketing › Subscribers (ROADMAP.md F-16d): newsletter sign-ups of one store
 * the session's seller owns: the sidebar's active store (stores are separate;
 * switching it refreshes the page). Read fresh on every request (personal data).
 */
export async function SubscribersData(props: {
  query: string | null;
  status: string | null;
  page: string | null;
}) {
  const [seller, { selected: store }] = await Promise.all([requireSeller(), getSellerStores()]);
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
