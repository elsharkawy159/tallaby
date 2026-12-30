"use client";

import { useEffect, useState } from "react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog";
import { answerWhatsappPrompt } from "@/actions/whatsapp-prompt";
import { Button, IconTile } from "@/components/ui";

/** Any window or menu that is open now. */
const OPEN_WINDOW = ':is([role="dialog"], [role="alertdialog"], [role="menu"])[data-state="open"]';

/** Partners who answered in this tab. Next can show the page again as it was before, and saving can fail: neither asks twice. */
const answered = new Set<string>();

/** Runs `then` as soon as nothing else is open. */
function whenNothingIsOpen(then: () => void): () => void {
  const observer = new MutationObserver(check);
  // Next frame: a window that opens with the page is there by then, and one that closes gives the focus back first.
  let frame = requestAnimationFrame(check);
  function check() {
    cancelAnimationFrame(frame);
    if (document.querySelector(OPEN_WINDOW)) return observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
    observer.disconnect();
    frame = requestAnimationFrame(then);
  }
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

/** Invites the partner to the WhatsApp group, once. Any answer counts, and we can't know who really joined, so we never say it. */
export function WhatsappPrompt({ partnerId, groupUrl }: { partnerId: string; groupUrl: string }) {
  const t = useTranslations("whatsappPrompt");
  const [open, setOpen] = useState(false);

  useEffect(() => (answered.has(partnerId) ? undefined : whenNothingIsOpen(() => setOpen(true))), [partnerId]);

  function answer() {
    setOpen(false);
    if (answered.has(partnerId)) return;
    answered.add(partnerId);
    // Not saved, it asks once more on the next visit. That is no reason to keep someone here.
    answerWhatsappPrompt().catch(() => undefined);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && answer()}>
      <DialogContent closeLabel={t("close")} className="flex max-w-[420px]! flex-col gap-4 p-6">
        <IconTile icon={WhatsAppIcon} tone="success" className="size-11 rounded-[14px] [&_svg]:size-5" />
        <div className="pe-6">
          <DialogTitle className="text-lg leading-normal font-bold text-(--s-ink)">{t("title")}</DialogTitle>
          <DialogDescription className="mt-1 text-[13.5px] leading-[1.7] text-pretty text-(--s-muted)">{t("body")}</DialogDescription>
        </div>
        <div className="flex flex-wrap gap-2 [&>*]:flex-1">
          <Button asChild>
            <a href={groupUrl} target="_blank" rel="noopener noreferrer" onClick={answer}>
              {t("join")}
            </a>
          </Button>
          <Button variant="outline" onClick={answer}>
            {t("later")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
