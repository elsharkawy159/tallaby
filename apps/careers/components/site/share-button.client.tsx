"use client";

import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui";

/** The phone's share sheet, or a copied link where there is none. */
export function ShareButton({ title, url }: { title: string; url: string }) {
  const t = useTranslations("job");
  const share = async () => {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      toast.success(t("copied"));
    } catch (error) {
      // Closing the share sheet isn't a failure.
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error(url);
    }
  };
  return (
    <Button variant="outline" onClick={share}>
      <Share2 aria-hidden />
      {t("share")}
    </Button>
  );
}
