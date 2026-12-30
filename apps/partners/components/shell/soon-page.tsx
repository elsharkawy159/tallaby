import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Card, EmptyState, PageContainer, PageHeader } from "@/components/ui";
import { requirePartner } from "@/lib/auth/session.server";
import { NAV, type NavKey } from "./nav.lib";

/** A page of the menu that isn't built yet. It says so, and never that there is nothing to show. */
export function soonPage(key: NavKey) {
  async function generateMetadata(): Promise<Metadata> {
    return { title: (await getTranslations("nav"))(key) };
  }
  async function SoonPage() {
    await requirePartner();
    const [t, tNav] = await Promise.all([getTranslations("soon"), getTranslations("nav")]);
    return (
      <PageContainer>
        <PageHeader title={tNav(key)} />
        <Card>
          <EmptyState icon={NAV.find((link) => link.key === key)!.icon} title={t("title")} description={t("body")} />
        </Card>
      </PageContainer>
    );
  }
  return { generateMetadata, SoonPage };
}
