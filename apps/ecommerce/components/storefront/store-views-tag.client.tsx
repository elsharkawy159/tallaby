"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

/**
 * Tallaby's own store-views tag (owner, 2026-10-27, PLAN.md SA-01): Tallaby's
 * GTM container on every published storefront, separate from the seller's
 * apps. It sends one `tallaby_page_view` per page, carrying the store id, to
 * Tallaby's GA4 property; the seller dashboard reads it back per store.
 *
 * - Its own data layer (`tallabyDataLayer`), so the seller's GTM or GA4 never
 *   sees these events and Tallaby's container never sees theirs.
 * - The container (~180 KB) loads once the visitor touches the page, or a few
 *   seconds after it has loaded (owner, 2026-12-26), so it never slows the
 *   first screen. Page views wait in the data layer; a visitor who leaves
 *   before that is not counted.
 * - Loads without the consent banner (owner decision, overrides D19 for this
 *   tag only). The seller's apps still wait for consent.
 * - The container id is checked by regex on the server before it gets here.
 */

const LAYER = "tallabyDataLayer";

declare global {
  interface Window {
    tallabyDataLayer?: unknown[];
  }
}

const FIRST_TOUCH = ["pointerdown", "keydown", "scroll"] as const;
const AFTER_LOAD_MS = 3_000;

/** True after the first touch, key or scroll, or `AFTER_LOAD_MS` after the page has loaded. */
function useAfterFirstScreen(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = (event?: Event) => {
      // A page can fire a scroll by itself while it loads (a slider): only a real one counts.
      if (event?.type === "scroll" && window.scrollY === 0) return;
      setReady(true);
    };
    const wait = () => {
      timer = setTimeout(() => go(), AFTER_LOAD_MS);
    };
    if (document.readyState === "complete") wait();
    else window.addEventListener("load", wait, { once: true });
    for (const type of FIRST_TOUCH) window.addEventListener(type, go, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", wait);
      for (const type of FIRST_TOUCH) window.removeEventListener(type, go);
    };
  }, []);
  return ready;
}

export function StoreViewsTag({ containerId, storeId }: { containerId: string; storeId: string }) {
  const pathname = usePathname();
  const ready = useAfterFirstScreen();

  // One page view per route, including client-side navigations.
  useEffect(() => {
    window[LAYER] = window[LAYER] || [];
    window[LAYER].push({
      event: "tallaby_page_view",
      tallaby_store_id: storeId,
      page_location: window.location.href,
      page_path: window.location.pathname,
      page_title: document.title,
    });
  }, [pathname, storeId]);

  if (!ready) return null;
  return (
    <Script
      id="tallaby-store-views"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','${LAYER}','${containerId}');`,
      }}
    />
  );
}
