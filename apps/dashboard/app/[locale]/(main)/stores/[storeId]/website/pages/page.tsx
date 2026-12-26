import { Suspense } from "react";
import { PageHeaderSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { storeProfilePaymentMethods } from "@workspace/lib/payments/store-methods";
import { getStorefrontGateway } from "@workspace/lib/payments/store-gateways/server";
import { parseStoreCurrency } from "@workspace/lib";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { publicStoreSocialLinks } from "@workspace/lib/stores";
import { storeUrl } from "@workspace/lib/storefront";
import { PageContainer } from "@/components/seller-ui";
import { SiteOfflineNote } from "../_components/site-offline-note";
import { storeFontVariables } from "../_components/store-fonts";
import { loadHeaderFooterScreen, loadWebsiteStore } from "../website.data";
import { WebsitePages } from "./pages.client";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("websitePages");
  return { title: t("title") };
}

/** Website › Header & footer (ROADMAP.md F-134): the header, the footer and the store's pages (PLAN.md P4-17). */
export default function WebsitePagesPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    // Full width: the settings and the live preview side by side.
    <PageContainer className="max-w-[1536px]">
      <Suspense fallback={<><PageHeaderSkeleton /><Skeleton className="h-[640px] rounded-(--s-r-card)" /></>}>
        <WebsitePagesPageContent params={params} />
      </Suspense>
    </PageContainer>
  );
}

async function WebsitePagesPageContent({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const store = await loadWebsiteStore(storeId);
  const { pages, chrome } = await loadHeaderFooterScreen(store);
  const contact = (store.contact ?? {}) as { phone?: string; email?: string; whatsapp?: string };

  return (
    <WebsitePages
      storeId={store.id}
      initial={pages}
      readOnly={store.status !== "active"}
      chrome={{
        ...chrome,
        fontClassName: storeFontVariables,
        store: {
          name: store.name,
          description: store.description,
          logoUrl: store.logoUrl,
          bannerUrl: store.bannerUrl,
          url: storeUrl(store.subdomain),
          contact: { phone: contact.phone ?? null, email: contact.email ?? null, whatsapp: contact.whatsapp ?? null },
          social: publicStoreSocialLinks(store.contact),
          paymentMethods: storeProfilePaymentMethods(store.settings, await getStorefrontGateway(store.id, store.sellerId).catch(() => null)),
          currency: parseStoreCurrency(store.settings).currency,
          policies: [],
        },
      }}
    >
      <SiteOfflineNote storeId={store.id} siteStatus={store.siteStatus} />
    </WebsitePages>
  );
}
