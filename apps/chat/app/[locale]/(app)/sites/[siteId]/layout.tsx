import { getTranslations } from "next-intl/server";
import { listOwnSites } from "@workspace/chat-agent";
import { SiteNav } from "@/components/manage/site-nav.client";
import { SiteStatusLine } from "@/components/manage/site-status";
import { Link } from "@/i18n/navigation";
import { requireSite, requireUser } from "@/lib/auth/session.server";

/** Each page checks the website again for itself: a layout isn't a gate. */
export default async function SiteLayout({ children, params }: LayoutProps<"/[locale]/sites/[siteId]">) {
  const { scope, host } = await requireSite((await params).siteId);
  const [t, sites] = await Promise.all([getTranslations("manage.nav"), listOwnSites(await requireUser())]);
  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <bdi dir="ltr" className="text-[17px] font-bold break-all text-(--s-ink)">
            {host}
          </bdi>
          {sites
            .filter((site) => site.scope.siteId !== scope.siteId)
            .map((site) => (
              <Link key={site.scope.siteId} href={`/sites/${site.scope.siteId}`} className="flex min-h-11 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
                <bdi dir="ltr">{site.host}</bdi>
              </Link>
            ))}
          <Link href="/start/new?new=1" className="flex min-h-11 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
            {t("add")}
          </Link>
        </div>
        <SiteStatusLine scope={scope} />
        <SiteNav siteId={scope.siteId} />
      </div>
      {children}
    </>
  );
}
