"use client";

import { useEffect } from "react";
import { AFFILIATE_PARAM, parseAffiliateCode } from "@workspace/lib/store-affiliates/link";

/**
 * A shopper opened an affiliate's link (`?aff=<code>`, F-199): tells the server once the page has
 * loaded, so store pages stay cached. The server checks the code and sets the cookie. Every other
 * visit sends nothing.
 */
export function AffiliateCapture() {
  useEffect(() => {
    const code = parseAffiliateCode(new URLSearchParams(window.location.search).get(AFFILIATE_PARAM));
    if (!code) return;
    fetch("/api/store-visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }), keepalive: true }).catch(() => {});
  }, []);
  return null;
}
