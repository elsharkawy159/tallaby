"use client";

import { useState } from "react";
import { Check, Copy, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { checkSite } from "@/actions/setup";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Note } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useServerAction } from "@/lib/use-server-action.client";

export function InstallCode({ siteId, code, verified }: { siteId: string; code: string; verified: boolean }) {
  const t = useTranslations("setup.install");
  const tCheck = useTranslations("setup.checks");
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const { pending, result, run } = useServerAction(checkSite, { ok: false, error: "generic" }, (answer) => answer.ok && answer.found === "verified" && router.refresh());
  const copy = async () => {
    await navigator.clipboard.writeText(code).then(
      () => setCopied(true),
      () => undefined,
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-(--s-r-card) bg-(--tallaby-teal-900) text-white max-[600px]:rounded-[20px]">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <span className="text-[12.5px] font-semibold text-white/70">{t("code")}</span>
          <Button size="sm" onClick={copy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{t(copied ? "copied" : "copy")}</span>
          </Button>
        </div>
        {/* Selected whole on a tap, for browsers that refuse the copy button. */}
        <pre aria-label={t("code")} tabIndex={0} dir="ltr" className="p-4 text-start text-[13px] leading-relaxed break-all whitespace-pre-wrap select-all">
          {code}
        </pre>
      </div>
      {!verified && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {!result && (
            <p className="flex items-center gap-2.5 text-[13px] text-(--s-muted)">
              <span aria-hidden className="size-2 shrink-0 animate-pulse rounded-full bg-accent" />
              {t("waiting")}
            </p>
          )}
          <Button variant="outline" className="ms-auto" disabled={pending} aria-busy={pending} onClick={() => run(siteId)}>
            {t("check")}
          </Button>
        </div>
      )}
      {result?.ok && result.found !== "verified" && (
        <Note role="alert" tone="amber" icon={TriangleAlert}>
          {tCheck(result.found)}
        </Note>
      )}
      {result && !result.ok && <SetupErrorNote error={result.error} />}
    </div>
  );
}
