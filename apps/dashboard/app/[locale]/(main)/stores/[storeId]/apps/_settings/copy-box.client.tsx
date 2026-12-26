"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import { SellerButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

/** A code, address or key with its Copy button. Always left to right. */
export function CopyBox({
  value,
  multiline,
  onCopied,
}: {
  value: string;
  /** Wrap instead of cutting: commands, and keys the seller must see whole. */
  multiline?: boolean;
  onCopied?: () => void;
}) {
  const t = useTranslations("storeApps.aiAssistants");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      onCopied?.();
    } catch {
      // Clipboard blocked (http, old browser): the text stays selectable.
    }
  };
  return (
    <div className="flex items-start gap-2 rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface-2) p-1.5 ps-3">
      <code
        dir="ltr"
        className={cn(
          "min-w-0 flex-1 py-1.5 text-start font-mono text-[12.5px] text-(--s-body) select-all",
          multiline ? "whitespace-pre-wrap break-all" : "truncate",
        )}
      >
        {value}
      </code>
      <SellerButton variant="mini" size="xs" onClick={copy}>
        {copied ? <Check className="text-success" aria-hidden /> : <Copy aria-hidden />}
        <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
      </SellerButton>
    </div>
  );
}
