import type { Metadata } from "next";
import { Blocks, CheckCircle2, Store, Wrench } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";
import { Refresh } from "@/components/setup/refresh.client";
import { StepHead } from "@/components/setup/step-head";
import { Steps } from "@/components/setup/steps";
import { Button, Card, IconTile } from "@/components/ui";
import { Link, redirect } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";
import { InstallCode } from "./install-code.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("setup.install");
  return { title: t("title") };
}

const PLACES = [["platform", Store], ["wordpress", Blocks], ["developer", Wrench]] as const;

export default async function InstallPage({ params }: PageProps<"/[locale]/start/[siteId]/install">) {
  const { scope, publicKey, ready, verified, website } = await requireSite((await params).siteId);
  if (!ready) return redirect({ href: `/start/${scope.siteId}`, locale: await getLocale() });
  const t = await getTranslations("setup.install");
  return (
    <>
      <Steps now="install" site={{ siteId: scope.siteId, ready }} />
      {/* The first shopper's page tells us too, so this fills in by itself. */}
      {!verified && <Refresh seconds={10} />}
      <StepHead title={t("title")} description={t("body")} />
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
        {verified && (
          <Card className="flex flex-col items-center gap-3 border-success p-[clamp(20px,5vw,32px)] text-center">
            <span className="grid size-16 place-items-center rounded-full bg-success-soft text-success">
              <CheckCircle2 aria-hidden className="size-8" />
            </span>
            <h2 role="status" className="text-lg font-bold text-(--s-ink)">
              {t("live")}
            </h2>
            <p className="text-[13.5px] text-(--s-muted)">{t("liveBody")}</p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button asChild>
                <Link href={`/sites/${scope.siteId}`}>{t("dashboard")}</Link>
              </Button>
              <Button asChild variant="outline">
                <a href={website} target="_blank" rel="noopener noreferrer">
                  {t("open")}
                </a>
              </Button>
            </div>
          </Card>
        )}
        <InstallCode siteId={scope.siteId} code={`<script src="${chatOrigin()}/widget.js" data-site="${publicKey}" async></script>`} verified={verified} />
        <section aria-labelledby="where" className="flex flex-col gap-3">
          <h2 id="where" className="text-[15px] font-bold text-(--s-ink)">
            {t("where")}
          </h2>
          <ul className="grid gap-3 min-[640px]:grid-cols-3">
            {PLACES.map(([place, icon]) => (
              <li key={place}>
                <Card className="flex h-full flex-col items-start gap-2.5 p-4">
                  <IconTile icon={icon} />
                  <h3 className="text-[13.5px] font-bold text-(--s-ink)">{t(place)}</h3>
                  <p className="text-[12.5px] leading-[1.8] text-pretty text-(--s-muted)">{t(`${place}Body`)}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
        {!verified && (
          <Link href={`/sites/${scope.siteId}`} className="flex min-h-11 items-center self-center text-[13px] font-semibold text-(--s-link) hover:underline">
            {t("later")}
          </Link>
        )}
      </div>
    </>
  );
}
