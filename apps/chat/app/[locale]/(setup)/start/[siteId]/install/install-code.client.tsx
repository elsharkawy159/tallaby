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
      {/* Selected whole on a tap, for browsers that refuse the copy button. */}
      <pre aria-label={t("code")} tabIndex={0} dir="ltr" className="overflow-x-auto rounded-xl bg-(--tallaby-teal-900) p-4 text-start text-[13px] leading-relaxed whitespace-pre-wrap break-all text-white select-all">
        {code}
      </pre>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button onClick={copy}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span aria-live="polite">{t(copied ? "copied" : "copy")}</span>
        </Button>
        {!verified && (
          <Button variant="outline" disabled={pending} aria-busy={pending} onClick={() => run(siteId)}>
            {t("check")}
          </Button>
        )}
      </div>
      {!verified && !result && <p className="text-[13px] text-(--s-muted)">{t("waiting")}</p>}
      {result?.ok && result.found !== "verified" && (
        <Note role="alert" tone="amber" icon={TriangleAlert}>
          {tCheck(result.found)}
        </Note>
      )}
      {result && !result.ok && <SetupErrorNote error={result.error} />}
    </div>
  );
}
