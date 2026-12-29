import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl } from "@workspace/lib/freelancers";
import type { PublicFreelancerCard } from "@workspace/lib/freelancers/server";
import { placeLabel } from "@workspace/lib/places";
import { Rating } from "@/components/service-card";
import { Card } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { getSavedIds } from "@/lib/saved.server";
import { SaveButton } from "./save-button.client";

/** Freelancers in a list. */
export function PersonGrid({ cards }: { cards: PublicFreelancerCard[] }) {
  return (
    <ul className="grid grid-cols-3 gap-4 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
      {cards.map((card) => (
        <li key={card.id} className="min-w-0">
          <PersonCard card={card} />
        </li>
      ))}
    </ul>
  );
}

const SHOWN_SKILLS = 4;

async function PersonCard({ card }: { card: PublicFreelancerCard }) {
  const [t, locale, saved] = await Promise.all([getTranslations("public"), getLocale(), getSavedIds()]);
  const place = [card.city, card.country && placeLabel(card.country, locale)].filter(Boolean).join(t("comma"));
  return (
    <Card className="relative flex h-full flex-col gap-3.5 p-(--s-pad-card) transition-shadow duration-150 hover:shadow-(--s-shadow-hover) has-[a:focus-visible]:border-(--s-primary)">
      <SaveButton kind="freelancer" id={card.id} name={card.name} saved={saved && saved.has(card.id)} page={`/freelancers/${card.username}`} />
      <div className="flex items-center gap-3.5 pe-11">
        <Avatar name={card.name} src={freelancerImageUrl(card.photoPath)} size={60} />
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-(--s-ink)">
            <Link href={`/freelancers/${card.username}`} className="outline-none after:absolute after:inset-0">
              <bdi>{card.name}</bdi>
            </Link>
          </h3>
          <p className="truncate text-[13px] text-(--s-body)">
            <bdi>{card.jobTitle}</bdi>
          </p>
          <p className="truncate text-xs text-(--s-subtle)">{place}</p>
        </div>
      </div>
      {card.skills.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {card.skills.slice(0, SHOWN_SKILLS).map((skill) => (
            <li key={skill} className="max-w-full truncate rounded-full bg-(--s-fill) px-2.5 py-1 text-xs text-(--s-muted)">
              {skill}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-(--s-line-soft) pt-3">
        {card.ratingCount > 0 && <Rating count={card.ratingCount} sum={(card.ratingAverage ?? 0) * card.ratingCount} />}
        <span className="text-xs text-(--s-subtle)">{card.isAvailable ? t("servicesCount", { count: card.services }) : t("busy")}</span>
      </div>
    </Card>
  );
}
