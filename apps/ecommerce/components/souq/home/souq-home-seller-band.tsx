import { useTranslations } from "next-intl";
import { SELL_ON_TALLABY_URL } from "@/lib/souq/souq-links.lib";

/** The seller pitch at the end of the home page (design proposal §4). */
export function SouqHomeSellerBand() {
  const t = useTranslations("souq.home");
  return (
    <section
      aria-labelledby="souq-home-seller"
      className="flex flex-col gap-3 rounded-xl bg-(--souq-brand) p-5 text-white md:flex-row md:items-center md:gap-6 md:px-8 md:py-6.5"
    >
      <div className="min-w-0">
        <h2 id="souq-home-seller" className="text-lg font-extrabold md:text-[22px] md:leading-8">
          {t("sellerTitle")}
        </h2>
        <p className="mt-0.5 text-[13px] leading-6 text-[#cfe3e8] md:text-sm">{t("sellerBody")}</p>
      </div>
      <a
        href={SELL_ON_TALLABY_URL}
        className="inline-flex h-11 shrink-0 items-center justify-center self-start rounded-lg bg-(--souq-deal) px-5.5 text-sm font-bold text-[#1b1404] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:ms-auto md:self-center"
      >
        {t("sellerCta")}
      </a>
    </section>
  );
}
