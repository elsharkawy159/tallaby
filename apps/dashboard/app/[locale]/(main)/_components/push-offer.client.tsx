"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BellRing, X } from "lucide-react";
import { toast } from "sonner";
import { IconButton, IconTile, SellerButton, SellerCard } from "@/components/seller-ui";
import { isPushCapable, subscribeDevice } from "@/lib/push/push-device.client";

/** "Not now" hides the card on this device for good; it is a convenience, so storage errors just show it again. */
const DISMISS_KEY = "tallaby:push-offer-dismissed";

function dismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Private mode: it shows again next time.
  }
}

/**
 * Phone alerts, offered from a small card on the home instead of the system prompt on first load
 * (F-145a, P0 #9). The home renders it only once the seller has a real order or finished setup. It
 * shows only while this device can get alerts and was never asked; the button runs the same enable
 * flow as before (subscribeDevice). A device that already allowed alerts is re-saved silently by
 * PushEnablePrompt in the layout.
 */
export function PushOfferCard({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("pushPrompt");
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!publicKey || !isPushCapable() || Notification.permission !== "default" || dismissed()) return;
    // Browser-only state (permission, localStorage), read once after mount so SSR markup stays empty.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(true);
  }, [publicKey]);

  if (!open || !publicKey) return null;

  const enable = async () => {
    setPending(true);
    const result = await subscribeDevice(publicKey);
    setPending(false);
    if (result.ok) {
      toast.success(t("offerDone"));
      setOpen(false);
      return;
    }
    // Still "default": the browser didn't show its prompt; the card stays for another tap.
    if (Notification.permission !== "default") setOpen(false);
  };

  const close = () => {
    rememberDismissed();
    setOpen(false);
  };

  return (
    <SellerCard role="region" aria-label={t("offerTitle")} className="sui-rise flex items-start gap-3 p-4 print:hidden">
      <IconTile icon={BellRing} tone="primary" className="size-10 shrink-0 rounded-[13px] [&_svg]:size-[18px]" />
      <div className="min-w-0 flex-1">
        <b className="block text-pretty text-(length:--s-fs-md) font-bold leading-normal text-(--s-ink)">{t("offerTitle")}</b>
        <p className="mt-0.5 text-pretty text-[12.5px] leading-[1.6] text-(--s-muted)">{t("offerBody")}</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <SellerButton size="xs" onClick={enable} disabled={pending} aria-busy={pending}>
            {t("offerCta")}
          </SellerButton>
          <SellerButton variant="mini" size="xs" onClick={close}>
            {t("offerLater")}
          </SellerButton>
        </div>
      </div>
      <IconButton aria-label={t("close")} onClick={close} className="size-8 shrink-0 rounded-[10px] [&_svg]:size-4">
        <X />
      </IconButton>
    </SellerCard>
  );
}
