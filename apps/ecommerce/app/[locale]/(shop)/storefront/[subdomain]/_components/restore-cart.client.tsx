"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { restoreReminderCart } from "@/actions/cart-restore";
import { useCart } from "@/providers/cart-provider";

/**
 * Opened from a cart reminder (F-158): refills an empty cart once, then shows
 * it. The token leaves the address bar, so sharing or reloading the page never
 * runs it again.
 */
export function RestoreCart({ token, children }: { token: string; children: ReactNode }) {
  const t = useTranslations("storefront");
  const { refreshCart } = useCart();
  const [done, setDone] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("restore");
    window.history.replaceState(null, "", url);
    void restoreReminderCart(token)
      .then(({ restored }) => (restored ? refreshCart() : undefined))
      .catch(() => {})
      .finally(() => setDone(true));
  }, [token, refreshCart]);

  if (done) return children;
  return (
    <p role="status" className="py-14 text-center text-sm text-(--sf-muted)">
      {t("cartRestoring")}
    </p>
  );
}
