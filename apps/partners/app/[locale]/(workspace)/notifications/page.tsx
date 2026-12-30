import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { listPartnerBells, PARTNER_BELLS_SHOWN } from "@workspace/lib/partners/server";
import { bellItems } from "@/components/bell/bell.lib";
import { PageContainer, PageHeader } from "@/components/ui";
import { requirePartner } from "@/lib/auth/session.server";
import { Notifications } from "./notifications.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("bell"))("title") };
}

export default async function NotificationsPage() {
  const partner = await requirePartner();
  const [t, locale, rows] = await Promise.all([getTranslations("bell"), getLocale(), listPartnerBells(partner.id)]);
  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("pageBody", { count: PARTNER_BELLS_SHOWN })} />
      <Notifications initial={bellItems(rows, t, locale)} />
    </PageContainer>
  );
}
