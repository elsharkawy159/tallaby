import type { Metadata } from "next";
import { CheckCircle2, Code } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";
import { Refresh } from "@/components/setup/refresh.client";
import { Steps } from "@/components/setup/steps";
import { Button, SectionCard } from "@/components/ui";
import { Link, redirect } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";
import { InstallCode } from "./install-code.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("setup.install");
  return { title: t("title") };
}

const PLACES = ["platform", "wordpress", "developer"] as const;

export default async function InstallPage({ params }: PageProps<"/[locale]/start/[siteId]/install">) {
  const { scope, publicKey, ready, verified, website } = await requireSite((await params).siteId);
  if (!ready) return redirect({ href: `/start/${scope.siteId}`, locale: await getLocale() });
  const t = await getTranslations("setup.install");
  return (
    <>
      <Steps now="install" site={{ siteId: scope.siteId, ready }} />
      {verified ? (
        <SectionCard icon={CheckCircle2} tone="success" title={<span role="status">{t("live")}</span>} description={t("liveBody")}>
          <div className="flex flex-wrap gap-2.5">
            <Button asChild>
              <Link href={`/sites/${scope.siteId}`}>{t("dashboard")}</Link>
            </Button>
            <Button asChild variant="outline">
              <a href={website} target="_blank" rel="noopener noreferrer">
                {t("open")}
              </a>
            </Button>
          </div>
        </SectionCard>
      ) : (
        // The first shopper's page tells us too, so this fills in by itself.
        <Refresh seconds={10} />
      )}
      <SectionCard icon={Code} title={t("title")} description={t("body")}>
        <InstallCode siteId={scope.siteId} code={`<script src="${chatOrigin()}/widget.js" data-site="${publicKey}" async></script>`} verified={verified} />
        {!verified && (
          <Link href={`/sites/${scope.siteId}`} className="flex min-h-11 items-center self-start text-[13px] font-semibold text-(--s-link) hover:underline">
            {t("later")}
          </Link>
        )}
        <div className="flex flex-col gap-3">
          <h3 className="text-[13.5px] font-bold text-(--s-ink)">{t("where")}</h3>
          <dl className="flex flex-col gap-3 text-[13px] leading-[1.8]">
            {PLACES.map((place) => (
              <div key={place}>
                <dt className="font-semibold text-(--s-text)">{t(place)}</dt>
                <dd className="text-(--s-muted)">{t(`${place}Body`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </SectionCard>
    </>
  );
}
