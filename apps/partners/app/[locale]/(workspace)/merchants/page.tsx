import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { showQuery } from "@/components/invite/invite.lib";
import { InviteDialog } from "@/components/invite/invite-dialog.client";
import { invitingOff, inviteWays, mayCancelInvites } from "@/components/invite/inviting.server";
import { LoadingCards, Note, PageContainer, PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requirePartner } from "@/lib/auth/session.server";
import { merchantsQuery, type AddressParams } from "@/lib/list-query.lib";
import { MerchantsData } from "./merchants.data";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("merchants") };
}

export default async function MerchantsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const partner = await requirePartner();
  const [t, tOff, params, off, ways, mayCancel] = await Promise.all([getTranslations("merchants"), getTranslations("invite.off"), searchParams, invitingOff(partner), inviteWays(partner), mayCancelInvites(partner)]);
  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("body")} actions={ways && <InviteDialog ways={ways} place="page" />} />
      {off && (
        <Note>
          {tOff.rich(off, {
            link: (words) => (
              <Link href="/team/invites" className="font-semibold text-(--s-link)">
                {words}
              </Link>
            ),
          })}
        </Note>
      )}
      <Suspense fallback={<LoadingCards label={t("loading")} cards={1} />}>
        <MerchantsData partnerId={partner.id} percent={partner.terms.percent} query={merchantsQuery(params)} invitesQuery={showQuery(params)} ways={ways} mayCancel={mayCancel} />
      </Suspense>
    </PageContainer>
  );
}
