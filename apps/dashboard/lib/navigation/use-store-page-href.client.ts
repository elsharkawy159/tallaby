"use client";

import { useParams } from "next/navigation";
import { isUuid } from "@/lib/auth/access.lib";
import { storePageHref } from "./storeless-routes.lib";

/** The store in the address on a `/stores/<id>/…` page, else null. Navigation only, never a write target. */
export function useUrlStoreId(): string | null {
  const params = useParams<{ storeId?: string | string[] }>();
  const id = params?.storeId;
  return typeof id === "string" && isUuid(id) ? id : null;
}

/**
 * Links to moved account pages (`/orders…`, `/orders/customers`) from a store
 * page point at the same store (`storePageHref`); elsewhere they stay as is and
 * the old address redirects to the selected store.
 */
export function useStorePageHref(): (href: string) => string {
  const storeId = useUrlStoreId();
  return (href) => storePageHref(storeId, href);
}
