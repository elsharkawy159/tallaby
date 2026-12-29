"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Eye } from "lucide-react";

import type { WhatsAppLocale } from "@workspace/lib/whatsapp/events";
import { SellerButton } from "@/components/seller-ui";
import { whatsAppEventPreview, type PreviewedEvent } from "./whatsapp-preview.lib";

/** "Preview" and, when open, the fixed Tallaby message in both languages with the store's name. */
export function MessagePreview({ event, storeName }: { event: PreviewedEvent; storeName: string }) {
  const t = useTranslations("whatsappApp");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start gap-3">
      <SellerButton size="xs" variant="mini" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Eye aria-hidden />
        {open ? t("events.hidePreview") : t("events.preview")}
      </SellerButton>
      {open && (
        <div className="grid w-full grid-cols-2 gap-3 max-[720px]:grid-cols-1">
          {(["ar", "en"] as const satisfies readonly WhatsAppLocale[]).map((language) => (
            <figure key={language} className="flex flex-col gap-1.5">
              <figcaption className="text-xs font-semibold text-(--s-subtle)">{t(`events.previewLanguage.${language}`)}</figcaption>
              <p
                dir={language === "ar" ? "rtl" : "ltr"}
                lang={language}
                className="whitespace-pre-line rounded-2xl rounded-ss-sm bg-[#E7FFDB] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#111B21] shadow-[0_1px_1px_rgb(0_0_0/0.08)]"
              >
                {whatsAppEventPreview(event, language, storeName)}
              </p>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
