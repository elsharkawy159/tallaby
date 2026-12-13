"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { selectStore } from "@/components/dashboard/store-switcher.server";

/**
 * Makes the store in the address the selected one (the `tallaby_store`
 * cookie, a navigation preference only), then refreshes so the sidebar's
 * counts and links follow. Once per store per mount: if the cookie can't be
 * stored, it never loops.
 */
export function SelectStoreOnVisit({ storeId }: { storeId: string }) {
  const router = useRouter();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (done.current === storeId) return;
    done.current = storeId;
    selectStore(storeId)
      .then((result) => {
        if (result.success) router.refresh();
      })
      .catch(() => {});
  }, [storeId, router]);
  return null;
}
