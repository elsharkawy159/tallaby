"use client";

import { useEffect } from "react";

/** The shapes of a partner's and an employee's code, written out: their module would bring its validation library to every page. */
const CODE = /^(?:[A-HJ-NP-Z2-9]{7}|E[0-9]{6})$/i;

/** Tells our server that a page opened by somebody's link has loaded (F-202d). Keeps nothing in the browser. */
export function LinkVisit() {
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const code = query.get("ref")?.trim();
    if (!code || !CODE.test(code)) return;
    void fetch("/api/link-visit", { method: "POST", keepalive: true, body: JSON.stringify({ code, source: query.get("l")?.slice(0, 200) }) }).catch(() => undefined);
  }, []);
  return null;
}
