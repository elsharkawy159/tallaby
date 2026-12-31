"use client";

import { useLocale, useTranslations } from "next-intl";
import { PowerOff, Wallet } from "lucide-react";
import { TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { Link, usePathname } from "@/i18n/navigation";
import { TOP_UP_TO_GO_ONLINE_HREF } from "@/lib/billing/top-up-to-go-online.lib";
import { formatPiastres } from "@/lib/i18n/format";
import { useSessionPopup } from "./use-session-popup.client";

/**
 * Opens by itself on Home when every store is offline because the trial ended
 * with no top-up (docs/seller-top-up-rules.md §4): why, and the top-up that
 * brings the stores back. Home itself stays the normal one (owner, 2026-12-31);
 * once this is closed, its top-up notice (OrdersLockedNotice) stays on the page.
 */
export function StoreOfflineDialog() {
  const t = useTranslations("orderLock");
  const tDialog = useTranslations("negativeWalletDialog");
  const locale = useLocale();
  const onHome = usePathname() === "/";
  const [open, onOpenChange] = useSessionPopup("tallaby:store-offline-dialog", onHome);

  return (
    <Dialog open={open && onHome} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="items-center text-center sm:text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
            <PowerOff className="size-6" aria-hidden />
          </span>
          <DialogTitle className="text-balance leading-snug">{t("offlineTitle")}</DialogTitle>
          <DialogDescription className="text-pretty">
            {t("offlineBody", { amount: formatPiastres(TOP_UP_MIN_PIASTRES, locale) })}
          </DialogDescription>
        </DialogHeader>
        <p className="text-pretty text-center text-[13px] text-muted-foreground">{t("offlineHomeNote")}</p>
        <DialogFooter className="gap-2 sm:justify-center">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {tDialog("later")}
          </Button>
          <Button asChild variant="accent">
            <Link href={TOP_UP_TO_GO_ONLINE_HREF} onClick={() => onOpenChange(false)}>
              <Wallet aria-hidden />
              {t("topUp")}
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
