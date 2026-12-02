"use client";

import { useEffect, useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
import type { SiteLocale } from "@workspace/store-sections";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";
import { fillPrompt } from "./paste-code.lib";

type Translator = { (key: string, values?: Record<string, string | number>): string; raw(key: string): unknown };

/**
 * "Copy prompt for ChatGPT": our rules for the page, with one line the seller
 * writes. `wanted`: what that line says at first. `bare`: without its box and
 * title, inside a place that already says what it is.
 */
export function PromptBox({ storeName, siteLocale, wanted, bare = false }: { storeName: string; siteLocale: SiteLocale; wanted?: string; bare?: boolean }) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  const id = useId();
  const [page, setPage] = useState(() => wanted ?? t("prompt.page"));
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  useEffect(() => {
    if (copied !== "yes") return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const text = fillPrompt(t.raw("prompt.text") as string, {
    store: storeName,
    page: page.trim() || t("prompt.page"),
    language: t.raw(`prompt.language.${siteLocale}`) as string,
    buy: t.raw(`prompt.buy.${siteLocale}`) as string,
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };
  return (
    <section className={bare ? "space-y-2.5" : "space-y-3 rounded-xl border bg-muted/30 p-4"} {...(bare ? { "aria-label": t("prompt.copy") } : { "aria-labelledby": `${id}-title` })}>
      {!bare && (
        <div className="space-y-0.5">
          <h3 id={`${id}-title`} className="text-sm font-semibold">
            {t("prompt.title")}
          </h3>
          <p className="text-xs text-muted-foreground">{t("prompt.body")}</p>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-page`} className="text-xs">
          {t(wanted ? "part.promptLabel" : "prompt.label")}
        </Label>
        <div className={bare ? "flex flex-col gap-2" : "flex gap-2 max-sm:flex-col"}>
          {bare ? (
            <Textarea id={`${id}-page`} value={page} maxLength={300} rows={2} onChange={(event) => setPage(event.target.value)} className="min-h-0 resize-none bg-background text-[13px] leading-relaxed" />
          ) : (
            <Input id={`${id}-page`} value={page} maxLength={300} onChange={(event) => setPage(event.target.value)} className="bg-background" />
          )}
          <Button type="button" variant="outline" onClick={() => void copy()} className="shrink-0">
            {copied === "yes" ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{t(copied === "yes" ? "prompt.copied" : "prompt.copy")}</span>
          </Button>
        </div>
      </div>
      {/* The browser refused: the seller copies it by hand. */}
      {copied === "no" && (
        <div className="space-y-1.5">
          <p className="text-xs">{t("prompt.byHand")}</p>
          <textarea readOnly value={text} rows={5} dir="auto" onFocus={(event) => event.target.select()} aria-label={t("prompt.copy")} className="w-full rounded-lg border bg-background p-2 text-xs" />
        </div>
      )}
    </section>
  );
}
