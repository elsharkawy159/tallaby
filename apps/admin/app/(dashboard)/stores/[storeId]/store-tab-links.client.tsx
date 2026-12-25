"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { tabForHash, type StorePageTab } from "./store-tabs.lib";

/** Old `#integrations` links: the server never sees the hash, so the browser opens the tab it names. */
export function StoreHashRedirect({ storeId, open }: { storeId: string; open: StorePageTab }) {
  const router = useRouter();
  useEffect(() => {
    const follow = () => {
      const tab = tabForHash(window.location.hash, open);
      if (tab) router.replace(`/stores/${storeId}?tab=${tab}`);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [router, storeId, open]);
  return null;
}

/** Scrolls to a part of the tab. Render it after the parts, so it runs once they have loaded. */
export function ScrollToPart({ id }: { id: string }) {
  useEffect(() => {
    document.getElementById(id)?.scrollIntoView();
  }, [id]);
  return null;
}
