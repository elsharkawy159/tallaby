import { HandCoins } from "lucide-react";
import { useTranslations } from "next-intl";
import { REFERRAL_RATE_PERCENT } from "@workspace/lib/referrals";
import { Link } from "@/i18n/navigation";
import { SellerButton } from "@/components/seller-ui";
import { isPartnerClosed } from "../earn/earn.query";

/**
 * The affiliate program on the home page (ROADMAP.md F-37h, owner 2026-11-16):
 * 20 % of what each invited seller pays for a year (owner, 2026-12-29), linking to /earn. Same dark teal
 * and amber as the /earn hero. The rate comes from the referral rules, never typed.
 * A closed partner has no link to get, so no card (F-202a). `sellerId` is the session's.
 */
export async function AffiliateCard({ sellerId }: { sellerId: string }) {
  return (await isPartnerClosed(sellerId)) ? null : <AffiliateCardView />;
}

/** The card itself, unseen, so its place has the exact height in both languages at every width. */
export function AffiliateCardSkeleton() {
  return (
    <div inert className="animate-pulse rounded-[22px] bg-muted">
      <div className="invisible">
        <AffiliateCardView />
      </div>
    </div>
  );
}

function AffiliateCardView() {
  const t = useTranslations("home.affiliate");
  const rate = `${REFERRAL_RATE_PERCENT}%`;

  return (
    // Always dark, in both themes, like the /earn hero.
    <section
      aria-labelledby="affiliate-title"
      className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 overflow-hidden rounded-[22px] bg-(--tallaby-teal-900) px-(--s-pad-card) py-[18px] text-white max-[720px]:grid-cols-[auto_minmax(0,1fr)] max-[600px]:px-4"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-y-1/2 end-[-10%] start-[55%] bg-[radial-gradient(50%_50%_at_50%_40%,rgb(253_173_40/.22),transparent_70%)]"
      />
      <div
        aria-hidden
        className="relative grid size-[58px] shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-center"
      >
        <b
          dir="ltr"
          className="block font-montserrat text-lg font-extrabold leading-none text-(--tallaby-amber-600)"
        >
          {rate}
        </b>
      </div>
      <div className="relative min-w-0">
        <h2 id="affiliate-title" className="text-(length:--s-fs-sub) font-bold">
          {t("title")}
        </h2>
        <p className="text-pretty text-[13px] text-[#c6d8dc]">
          {t("description", { rate })}
        </p>
      </div>
      <SellerButton
        asChild
        size="sm"
        className="relative max-[720px]:col-span-full max-[720px]:w-full"
      >
        <Link href="/earn">
          <HandCoins aria-hidden />
          {t("cta")}
        </Link>
      </SellerButton>
    </section>
  );
}
