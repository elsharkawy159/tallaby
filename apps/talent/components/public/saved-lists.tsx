import { Heart } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryNames } from "@workspace/lib/freelancers";
import { listTalentSaved } from "@workspace/lib/freelancers/server";
import { Button, Card, EmptyState } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getCategories } from "@/lib/talent.server";
import { ServiceGrid } from "./list-parts";
import { PersonGrid } from "./person-card";

/** What someone saved, the last first. `limit` is for the overview. `userId` comes from the session. */
export async function SavedLists({ userId, limit }: { userId: string; limit?: number }) {
  const [t, locale, categories, { services, freelancers }] = await Promise.all([getTranslations("saved"), getLocale(), getCategories(), listTalentSaved(userId)]);
  if (services.length + freelancers.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={Heart}
          title={t("emptyTitle")}
          description={t("emptyBody")}
          action={
            <Button asChild variant="outline">
              <Link href="/services">{t("browse")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }
  const heading = "text-[15px] font-bold text-(--s-ink)";
  const Heading = limit ? "h3" : "h2";
  return (
    <div className="flex flex-col gap-7">
      {services.length > 0 && (
        <section className="flex flex-col gap-3">
          <Heading className={heading}>{t("services")}</Heading>
          <ServiceGrid cards={services.slice(0, limit)} names={talentCategoryNames(categories, locale)} />
        </section>
      )}
      {freelancers.length > 0 && (
        <section className="flex flex-col gap-3">
          <Heading className={heading}>{t("freelancers")}</Heading>
          <PersonGrid cards={freelancers.slice(0, limit)} />
        </section>
      )}
    </div>
  );
}
