import type { Metadata } from "next";
import { CheckCircle2, LoaderCircle, TriangleAlert } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { readSiteProgress } from "@workspace/chat-agent";
import { Refresh } from "@/components/setup/refresh.client";
import { Steps } from "@/components/setup/steps";
import { Button, Note, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";
import { priceText } from "@/lib/price-text.lib";
import { FileForm } from "./file-form.client";
import { SiteActions } from "./site-actions.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("setup.steps");
  return { title: t("found") };
}

/** What was found so far. It fills in by itself while the store is being read. */
export default async function FoundPage({ params }: PageProps<"/[locale]/start/[siteId]">) {
  const { scope, host, ready, verified } = await requireSite((await params).siteId);
  const [t, tReason, locale, progress] = await Promise.all([getTranslations("setup.found"), getTranslations("setup.reasons"), getLocale(), readSiteProgress(scope)]);
  const { state, reason, samples, fromFile } = progress;
  const reading = state === "reading";
  // An update that failed leaves what there was.
  const failed = state === "stopped" && !ready;
  return (
    <>
      <Steps now="found" site={{ siteId: scope.siteId, ready }} />
      {reading && <Refresh seconds={2.5} />}
      <SectionCard icon={reading ? LoaderCircle : failed ? TriangleAlert : CheckCircle2} tone={failed ? "danger" : reading ? "primary" : "success"} title={<span role="status">{t(reading ? "reading" : failed ? "stopped" : fromFile ? "fromFile" : "done")}</span>} description={<bdi dir="ltr">{host}</bdi>}>
        {reason && (
          <Note tone="amber" icon={TriangleAlert}>
            {tReason(reason)}
          </Note>
        )}
        {!failed && (
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-[15px] font-bold text-(--s-ink)">
            <span>{t("products", { count: progress.products })}</span>
            {!fromFile && <span>{t("pages", { count: progress.pages })}</span>}
          </p>
        )}
        {samples.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-6">
            {samples.map(({ title, image, price, currency }, index) => (
              <li key={index} className="flex min-w-0 flex-col gap-1.5 text-[12.5px]">
                <span className="relative aspect-square overflow-hidden rounded-xl bg-(--s-fill)">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the store's own photo, at its own address */}
                  {image && <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />}
                </span>
                <span dir="auto" className="line-clamp-2 leading-normal font-semibold text-(--s-text)">
                  {title}
                </span>
                <span className="text-(--s-muted)">{price === null ? t("noPrice") : priceText(price, currency, locale)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[13px] text-(--s-muted) empty:hidden">{reading && (ready ? t("readingBody") : `${t("readingBody")} ${t("waiting")}`)}</p>
        <div className="flex flex-wrap items-center gap-2.5">
          {ready && (
            <Button asChild>
              <Link href={`/start/${scope.siteId}/look`}>{t("next")}</Link>
            </Button>
          )}
          <SiteActions siteId={scope.siteId} canRead={!reading} canChange={!verified} />
        </div>
      </SectionCard>
      {!reading && (failed || fromFile || reason) && <FileForm siteId={scope.siteId} replaces={ready} currency={samples.find((sample) => sample.currency)?.currency ?? "EGP"} />}
    </>
  );
}
