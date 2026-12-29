import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { readStoreSocialLinks } from "@workspace/lib/stores";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadWebsiteStorePage } from "@/lib/stores/website-page.server";
import { SiteOfflineNote } from "../../website/_components/site-offline-note";
import { StoreSocialLinks } from "../../website/social/social.client";
import { toSocialRows } from "../../website/social/social.dto";
import { SettingsHeader } from "../settings-header";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("websiteSocial");
  return { title: t("title") };
}

/**
 * Store settings › Social links (F-145c; was Website › Social media, PLAN.md
 * §8.8, P4-15): linked platforms first, in their order, then the rest. Same
 * store check as before (loadWebsiteStorePage: builder rollout, own store).
 */
export default function StoreSocialSettingsPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="social" />
      <Suspense fallback={<FormCardSkeleton rows={4} />}>
        <StoreSocialSettingsContent params={params} />
      </Suspense>
    </>
  );
}

async function StoreSocialSettingsContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadWebsiteStorePage(storeId, "store.settings");
  const rows = toSocialRows(readStoreSocialLinks(store.contact));
  const contact = (store.contact ?? {}) as { whatsapp?: string; phone?: string };

  return (
    <StoreSocialLinks
      storeId={store.id}
      storeName={store.name}
      initial={rows}
      suggestedWhatsapp={contact.whatsapp || contact.phone || ""}
      readOnly={store.status !== "active"}
    >
      <SiteOfflineNote storeId={store.id} siteStatus={store.siteStatus} />
    </StoreSocialLinks>
  );
}
