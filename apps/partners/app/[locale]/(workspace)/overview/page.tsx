import { Suspense } from "react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { partnerLinkUrl } from "@workspace/lib/referrals";
import { PARTNERS_WHATSAPP_GROUP } from "@workspace/lib/partners/server";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { cn } from "@workspace/ui/lib/utils";
import { InviteDialog } from "@/components/invite/invite-dialog.client";
import { inviteWays } from "@/components/invite/inviting.server";
import { ShareLink } from "@/components/share-link.client";
import { LoadingCards, PageContainer, PageHeader } from "@/components/ui";
import { WhatsappPrompt } from "@/components/whatsapp-prompt.client";
import { Link } from "@/i18n/navigation";
import { requirePartner } from "@/lib/auth/session.server";
import { listHref, overviewDays, type AddressParams } from "@/lib/list-query.lib";
import { programNumbers } from "@/lib/program.lib";
import { OverviewData } from "./overview.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("overview") };
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const partner = await requirePartner();
  const [t, locale, params, ways] = await Promise.all([getTranslations("overview"), getLocale(), searchParams, inviteWays(partner)]);
  const days = overviewDays(params);
  return (
    <PageContainer>
      <PageHeader
        title={t.rich("title", { name: () => <bdi>{partner.name}</bdi> })}
        actions={
          <>
            <nav aria-label={t("period")} className="flex gap-1 rounded-full border border-(--s-field) bg-(--s-surface) p-1">
              {([7, 30] as const).map((option) => (
                <Link
                  key={option}
                  href={listHref("/overview", { days: option === 30 ? undefined : option })}
                  scroll={false}
                  aria-current={option === days ? "true" : undefined}
                  className={cn(
                    "inline-flex h-(--s-h-tab) items-center rounded-full px-4 text-[13px] font-semibold text-(--s-muted) no-underline transition-colors duration-150 hover:text-(--s-ink)",
                    option === days && "bg-(--s-solid) text-(--s-solid-fg) hover:text-(--s-solid-fg)",
                  )}
                >
                  {t("lastDays", { days: option })}
                </Link>
              ))}
            </nav>
            {ways && <InviteDialog ways={ways} place="page" />}
          </>
        }
      />
      <ShareLink url={partnerLinkUrl(partner.code, null, partnersOrigin())} title={t("link.title")} description={t("link.body", programNumbers(locale, partner.terms))} />
      <Suspense fallback={<LoadingCards label={t("loading")} cards={3} />}>
        <OverviewData partnerId={partner.id} terms={partner.terms} days={days} />
      </Suspense>
      {!partner.whatsappPromptSeen && <WhatsappPrompt partnerId={partner.id} groupUrl={PARTNERS_WHATSAPP_GROUP} />}
    </PageContainer>
  );
}
