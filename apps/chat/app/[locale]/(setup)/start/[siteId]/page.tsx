import type { Metadata } from "next";
import { ArrowRight, CheckCircle2, FileText, LoaderCircle, Package, TriangleAlert, type LucideIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { readSiteProgress } from "@workspace/chat-agent";
import { cn } from "@workspace/ui/lib/utils";
import { Refresh } from "@/components/setup/refresh.client";
import { Steps } from "@/components/setup/steps";
import { Button, Card, IconTile, Note } from "@/components/ui";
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
  const State = reading ? LoaderCircle : failed ? TriangleAlert : CheckCircle2;
  return (
    <>
      <Steps now="found" site={{ siteId: scope.siteId, ready }} />
      {reading && <Refresh seconds={2.5} />}
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
        <div className="flex flex-col items-center gap-3 pt-3">
          <span className={cn("grid size-16 place-items-center rounded-full", failed ? "bg-destructive-soft text-destructive" : reading ? "bg-primary-soft text-primary-ink" : "bg-success-soft text-success")}>
            <State aria-hidden className={cn("size-8", reading && "animate-spin")} />
          </span>
          <h1 role="status" className="text-center text-[clamp(22px,3.4vw,30px)] leading-[1.45] font-bold text-balance text-(--s-ink)">
            {t(reading ? "reading" : failed ? "stopped" : fromFile ? "fromFile" : "done")}
          </h1>
          <bdi dir="ltr" className="max-w-full truncate rounded-full bg-(--s-fill) px-3.5 py-1 text-[13px] font-semibold text-(--s-muted)">
            {host}
          </bdi>
        </div>

        {reading && (
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-(--s-fill)">
            <div className="setup-progress h-full w-1/3 rounded-full bg-(--s-primary)" />
          </div>
        )}
        {reason && (
          <Note tone="amber" icon={TriangleAlert}>
            {tReason(reason)}
          </Note>
        )}

        {!failed && (
          <div className={cn("grid gap-3", !fromFile && "grid-cols-2")}>
            <Stat icon={Package} text={t("products", { count: progress.products })} />
            {!fromFile && <Stat icon={FileText} text={t("pages", { count: progress.pages })} />}
          </div>
        )}
        {samples.length > 0 && (
          <Card className="p-(--s-pad-card) max-[600px]:p-4">
            <ul className="grid grid-cols-3 gap-3 min-[560px]:grid-cols-6">
              {samples.map(({ title, image, price, currency }, index) => (
                <li key={index} className="flex min-w-0 flex-col gap-1.5 text-[12.5px]">
                  <span className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-(--s-fill) text-(--s-faint)">
                    <Package aria-hidden className="size-7" />
                    {/* eslint-disable-next-line @next/next/no-img-element -- the store's own photo, at its own address */}
                    {image && <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />}
                  </span>
                  <span dir="auto" className="line-clamp-2 leading-normal font-semibold text-(--s-text)">
                    {title}
                  </span>
                  <span className={price === null ? "text-(--s-muted)" : "font-bold text-(--s-ink)"}>{price === null ? t("noPrice") : priceText(price, currency, locale)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <p className="text-center text-[13px] text-(--s-muted) empty:hidden">{reading && (ready ? t("readingBody") : `${t("readingBody")} ${t("waiting")}`)}</p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 [&_[role=alert]]:w-full">
          {ready && (
            <Button asChild className="max-[600px]:w-full">
              <Link href={`/start/${scope.siteId}/look`}>
                {t("next")}
                <ArrowRight aria-hidden className="rtl:-scale-x-100" />
              </Link>
            </Button>
          )}
          <SiteActions siteId={scope.siteId} canRead={!reading} canChange={!verified} />
        </div>
        {!reading && (failed || fromFile || reason) && <FileForm siteId={scope.siteId} replaces={ready} currency={samples.find((sample) => sample.currency)?.currency ?? "EGP"} />}
      </div>
    </>
  );
}

/** One thing that was read, with its count. */
function Stat({ icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <IconTile icon={icon} className="size-11 rounded-2xl [&_svg]:size-5" />
      <p className="text-[15px] font-bold text-(--s-ink)">{text}</p>
    </Card>
  );
}
