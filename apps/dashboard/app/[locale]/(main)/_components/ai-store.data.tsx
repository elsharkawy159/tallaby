import { ArrowLeft, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SellerButton, SellerCard } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { requireSeller } from "@/lib/auth/require-seller.server";
import { instagramConfigured } from "@/lib/instagram/business-discovery.server";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { aiStoreHomeOn } from "../ai-builder/builder-access.server";
import { boundStore } from "../ai-builder/builder-run.server";
import { loadLatestBuild } from "../ai-builder/builder.store.server";
import { AiStoreComposer } from "./ai-store-composer.client";
import type { HomeSnapshot } from "./home.queries";

/**
 * "Set up your store with AI", or by hand, above a new seller's setup steps
 * (ROADMAP.md F-158b, F-158g), for the store selected in the sidebar while it was never published.
 * With a build already under way for it, a link back to that build instead.
 * The home only calls this for the seller's own stores (`getHomeSnapshot`).
 */
export async function AiStoreData({ snapshot }: { snapshot: HomeSnapshot }) {
  const storeId = snapshot.setupStoreId;
  if (!storeId) return null;
  if (!aiStoreHomeOn()) return null;
  const { sellerId } = await requireSeller();
  const [state, build] = await Promise.all([boundStore(sellerId, storeId), loadLatestBuild(sellerId)]);
  if (state !== "ok") return null;

  const forThisStore = build && (build.storeId ?? build.targetStoreId) === storeId;
  if (forThisStore && (build.status !== "collecting" || build.state.intakeDone)) {
    const t = await getTranslations("home.aiStore");
    return (
      <SellerCard className="sui-rise flex flex-wrap items-center gap-3 p-5 max-[600px]:p-4">
        <Sparkles className="size-5 shrink-0 text-accent-ink" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold text-(--s-ink)">{t("continueTitle")}</h2>
          <p className="text-[13.5px] text-(--s-muted)">{t("continueDescription")}</p>
        </div>
        <SellerButton asChild variant="amber" className="min-h-11 max-[600px]:w-full">
          <Link href="/ai-builder">
            {t("continueCta")}
            <ArrowLeft className="ltr:rotate-180" aria-hidden />
          </Link>
        </SellerButton>
      </SellerCard>
    );
  }

  const money = (await loadStoreMoney(sellerId))[storeId];
  if (!money) return null;
  const { setup } = snapshot;
  return <AiStoreComposer readsPages={instagramConfigured()} storeId={storeId} currency={money.currency ?? "EGP"} replacesDesign={setup.brand || (setup.template && !setup.templatePreset)} />;
}
