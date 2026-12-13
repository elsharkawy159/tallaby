"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SellerButton } from "@/components/seller-ui";
import type { SellerButtonSize, SellerButtonVariant } from "@/components/seller-ui/buttons";

/**
 * "Share your store link" (F-145a): the phone's share sheet when there is one,
 * else copies the link. Give it only a live store's address
 * (getLiveSelectedStoreUrl), never an offline one.
 */
export function ShareStoreLinkButton({
  url,
  size = "sm",
  variant = "amber",
  className,
}: {
  url: string;
  size?: SellerButtonSize;
  variant?: SellerButtonVariant;
  className?: string;
}) {
  const t = useTranslations("shareStoreLink");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const share = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ url });
        return;
      } catch (error) {
        // The seller closed the share sheet: nothing to do.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(t("copied"));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  return (
    <SellerButton type="button" size={size} variant={variant} onClick={share} className={className}>
      {copied ? <Check aria-hidden /> : <Share2 aria-hidden />}
      {t("action")}
    </SellerButton>
  );
}
