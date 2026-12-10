import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { PageContainer } from "@/components/seller-ui";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { ListCardSkeleton } from "../_components/home.skeletons";
import { EarnSection } from "./earn.data";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("earn");
  return { title: t("metaTitle") };
}

/** Affiliate program ("برنامج التسويق بالعمولة", route /earn): the seller's referral link, commissions and withdrawals (ROADMAP.md F-37). */
export default function EarnPage() {
  return (
    <PageContainer narrow>
      <Suspense
        fallback={
          <>
            <Skeleton className="h-[184px] rounded-[28px] max-[600px]:rounded-[24px]" />
            <ListCardSkeleton />
          </>
        }
      >
        <EarnContent />
      </Suspense>
    </PageContainer>
  );
}

async function EarnContent() {
  const seller = await requireSeller().catch((error) => error);
  if (isAccessError(seller)) redirect({ href: seller.code === "no_seller" ? "/signup" : "/login", locale: await getLocale() });
  if (seller instanceof Error) throw seller;

  return <EarnSection sellerId={seller.sellerId} />;
}
