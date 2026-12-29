import { ExternalLink, MessagesSquare } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { SellerButton } from "@/components/seller-ui";

/** A page of talent.tallaby.com in the seller's language. The same account is signed in there. */
export const talentHref = (path: `/${string}`, locale: string) => `${talentOrigin()}${locale === "ar" ? "" : `/${locale}`}${path}`;

/** Ask for the service, or write to the freelancer, on Tallaby Talent (ROADMAP.md F-189g). */
export function TalentButtons({ freelancerId, serviceId }: { freelancerId: string; serviceId: string | null }) {
  const t = useTranslations("freelancers.contact");
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-2.5">
      {serviceId && (
        <SellerButton asChild className="w-full">
          <a href={talentHref(`/request/${serviceId}`, locale)} target="_blank" rel="noopener">
            {t("request")}
            <ExternalLink aria-hidden />
          </a>
        </SellerButton>
      )}
      <SellerButton variant={serviceId ? "outline" : "amber"} asChild className="w-full">
        <a href={talentHref(serviceId ? `/chat/service/${serviceId}` : `/chat/freelancer/${freelancerId}`, locale)} target="_blank" rel="noopener">
          <MessagesSquare aria-hidden />
          {t("chat")}
        </a>
      </SellerButton>
    </div>
  );
}
