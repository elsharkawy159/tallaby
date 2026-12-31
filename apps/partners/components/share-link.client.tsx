"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { useTranslations } from "next-intl";
import { Button, SectionCard } from "@/components/ui";
import { fieldClass } from "@/components/ui/fields";

const never = () => () => undefined;

/** Copies with the browser's clipboard, or the old way inside apps that block it. */
async function copyText(text: string, field: HTMLInputElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    field.focus();
    field.setSelectionRange(0, text.length);
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}

type CopyTexts = "overview.link" | "team.code" | "invite.code";

/** One line of text to copy, with what else can be done with it beside the button. `texts` names its words. */
export function CopyField({ value, label, texts, children }: { value: string; label: string; texts: CopyTexts; children?: React.ReactNode }) {
  const t = useTranslations(texts);
  const field = useRef<HTMLInputElement>(null);
  const [answer, setAnswer] = useState<"copied" | "copyFailed" | "copyFailedTouch" | null>(null);

  async function copy() {
    if (await copyText(value, field.current!)) return setAnswer("copied");
    setAnswer(matchMedia("(pointer: coarse)").matches ? "copyFailedTouch" : "copyFailed");
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={field} readOnly dir="ltr" value={value} aria-label={label} onFocus={(event) => event.currentTarget.select()} className={`${fieldClass} min-w-0 flex-1 basis-64 max-[600px]:basis-full`} />
        <Button onClick={copy} className="max-[600px]:flex-1">
          {answer === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
          {t(answer === "copied" ? "copied" : "copy")}
        </Button>
        {children}
      </div>
      <p role="status" className={answer && answer !== "copied" ? "-mt-1 text-[12.5px] font-semibold text-destructive" : "sr-only"}>
        {answer && t(answer)}
      </p>
    </>
  );
}

/** Opens WhatsApp with their link, for them to pick who gets it. */
export function ShareOnWhatsapp({ url }: { url: string }) {
  const t = useTranslations("overview.link");
  return (
    <Button asChild variant="outline" className="max-[600px]:flex-1">
      <a href={`https://wa.me/?text=${encodeURIComponent(t("message", { url }))}`} target="_blank" rel="noopener noreferrer">
        <WhatsAppIcon aria-hidden />
        {t("whatsapp")}
      </a>
    </Button>
  );
}

/** Somebody's own link, with the ways to send it. */
export function ShareLink({ url, title, description }: { url: string; title: string; description: string }) {
  const t = useTranslations("overview.link");
  // Most computers have no share window; the server can't know.
  const canShare = useSyncExternalStore(never, () => typeof navigator.share === "function", () => false);
  const message = t("message", { url });
  return (
    <SectionCard icon={Link2} title={title} description={description}>
      <CopyField value={url} label={title} texts="overview.link">
        <ShareOnWhatsapp url={url} />
        {canShare && (
          // Closing the share window is an answer, not an error.
          <Button variant="outline" onClick={() => navigator.share({ text: message }).catch(() => undefined)} className="max-[600px]:flex-1">
            <Share2 aria-hidden />
            {t("share")}
          </Button>
        )}
      </CopyField>
    </SectionCard>
  );
}
