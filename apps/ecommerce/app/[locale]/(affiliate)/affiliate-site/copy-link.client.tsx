"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

export function CopyLink({ link }: { link: string }) {
  const t = useTranslations("affiliatePortal");
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="min-h-10 shrink-0 rounded-full border border-(--a-line) px-4 text-sm font-bold text-(--a-brand) hover:border-(--a-brand)"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(link);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // No clipboard here: the link beside the button can be selected.
        }
      }}
    >
      <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
    </button>
  );
}
