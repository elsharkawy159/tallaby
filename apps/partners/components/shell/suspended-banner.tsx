import { CircleAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Partner } from "@workspace/lib/partners/server";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { Button } from "@/components/ui";

/** On every page of a suspended partner: why, what still works, and who to ask. */
export async function SuspendedBanner({ partner }: { partner: Partner }) {
  if (partner.status !== "suspended") return null;
  const [t, tCommon] = await Promise.all([getTranslations("suspended"), getTranslations("common")]);
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-(--s-line) bg-accent-soft px-(--s-pad-page) py-2.5 text-[13px] leading-[1.7] text-accent-ink max-[600px]:px-3">
      <span className="flex min-w-0 flex-1 basis-64 items-start gap-2">
        <CircleAlert aria-hidden className="mt-[3px] size-4 shrink-0" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <b className="block font-bold">{t("title")}</b>
          {partner.statusReason && <span className="block">{t("reason", { reason: partner.statusReason })}</span>}
          <span className="block">{t("body")}</span>
        </span>
      </span>
      <Button asChild variant="outline" size="sm">
        <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon />
          {tCommon("contact")}
        </a>
      </Button>
    </div>
  );
}
