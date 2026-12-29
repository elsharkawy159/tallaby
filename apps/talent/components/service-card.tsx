import Image from "next/image";
import { ImageIcon, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { ratingAverage, type FreelancerCategory } from "@workspace/lib/freelancers";
import { Card } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";

/** Stars and how many sellers gave them, or "new". */
export function Rating({ count, sum }: { count: number; sum: number }) {
  const t = useTranslations("services");
  const average = ratingAverage(count, sum);
  if (average === null) return <span className="text-xs font-semibold text-(--s-subtle)">{t("newService")}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-(--s-text)">
      <Star aria-hidden className="size-3.5 fill-accent text-accent" />
      {average.toFixed(1)}
      <span className="font-medium text-(--s-subtle)">({t("ratings", { count })})</span>
    </span>
  );
}

/** A service as sellers see it in the list. */
export function ServiceCard({
  title,
  category,
  cover,
  person,
  price,
  rating,
}: {
  title: string;
  category: FreelancerCategory | null;
  cover: string | null;
  person: { name: string; photo: string | null };
  /** Ready to read, "From 500 EGP". */
  price: string | null;
  rating: { count: number; sum: number };
}) {
  const t = useTranslations("categories");
  const tServices = useTranslations("services");
  return (
    <Card className="overflow-hidden">
      <div className="relative grid aspect-[16/10] place-items-center bg-(--s-tint) text-(--s-faint)">
        {cover ? <Image src={cover} alt="" fill sizes="320px" className="object-cover" /> : <ImageIcon aria-hidden className="size-7" />}
      </div>
      <div className="flex flex-col gap-2.5 p-(--s-pad-card)">
        {category && (
          <div>
            <span className="inline-flex h-6 items-center rounded-full bg-primary-soft px-2.5 text-xs font-semibold text-primary-ink">{t(category)}</span>
          </div>
        )}
        <b className="line-clamp-2 text-sm leading-[1.6] font-bold break-words text-(--s-ink)">{title || tServices("titleLabel")}</b>
        <div className="flex items-center gap-2">
          <Avatar name={person.name} src={person.photo} size={26} />
          <span className="min-w-0 truncate text-[13px] text-(--s-muted)">{person.name}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-(--s-line-soft) pt-2.5">
          <Rating {...rating} />
          {price && <span className="text-[13px] font-bold text-(--s-ink)">{price}</span>}
        </div>
      </div>
    </Card>
  );
}
