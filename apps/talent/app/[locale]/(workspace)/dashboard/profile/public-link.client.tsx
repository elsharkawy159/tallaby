"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button, SectionCard } from "@/components/ui";

/** The freelancer's public page: its address, and whether others can open it yet. */
export function PublicLink({ url, open }: { url: string; /** Has a service people can see. */ open: boolean }) {
  const t = useTranslations("profile.link");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      toast.error(t("copyFailed"));
    }
  };
  return (
    <SectionCard icon={Globe} title={t("title")} description={t(open ? "open" : "closed")}>
      <div className="flex flex-wrap items-center gap-2">
        <span dir="ltr" className="min-w-0 flex-1 basis-60 truncate rounded-(--s-r-field) bg-(--s-fill) px-3.5 py-2.5 text-start text-[13px] text-(--s-text)">
          {url.replace(/^https?:\/\//, "")}
        </span>
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {t(copied ? "copied" : "copy")}
        </Button>
        {open && (
          <Button asChild variant="outline" size="sm">
            <a href={url} target="_blank" rel="noopener">
              <ExternalLink aria-hidden />
              {t("view")}
            </a>
          </Button>
        )}
      </div>
    </SectionCard>
  );
}
