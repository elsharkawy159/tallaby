import Image from "next/image";
import { ImageIcon, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { ratingAverage } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";
import { Card } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";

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

/** A service as people see it in a list. */
export function ServiceCard({
  title,
  category,
  cover,
  person,
  price,
  rating,
  href,
  action,
}: {
  title: string;
  /** Its name in the page's language. */
  category: string | null;
  cover: string | null;
  person: { name: string; photo: string | null };
  /** Ready to read, "From 500 EGP". */
  price: string | null;
  rating: { count: number; sum: number };
  /** Its page. A preview has none. */
  href?: string;
  /** A button in the corner of the picture. */
  action?: React.ReactNode;
}) {
  const tServices = useTranslations("services");
  return (
    <Card className={cn("relative flex h-full flex-col overflow-hidden", href && "transition-shadow duration-150 hover:shadow-(--s-shadow-hover) has-[a:focus-visible]:border-(--s-primary)")}>
      <div className="relative grid aspect-[16/10] place-items-center bg-(--s-tint) text-(--s-faint)">
        {cover ? <Image src={cover} alt="" fill sizes="320px" className="object-cover" /> : <ImageIcon aria-hidden className="size-7" />}
      </div>
      {action}
      <div className="flex flex-1 flex-col gap-2.5 p-(--s-pad-card)">
        {category && (
          <div>
            <span className="inline-flex h-6 items-center rounded-full bg-primary-soft px-2.5 text-xs font-semibold text-primary-ink">{category}</span>
          </div>
        )}
        <b className="line-clamp-2 text-sm leading-[1.6] font-bold break-words text-(--s-ink)">
          {href ? (
            <Link href={href} className="outline-none after:absolute after:inset-0">
              <bdi>{title}</bdi>
            </Link>
          ) : (
            title || tServices("titleLabel")
          )}
        </b>
        <div className="flex items-center gap-2">
          <Avatar name={person.name} src={person.photo} size={26} />
          <span className="min-w-0 truncate text-[13px] text-(--s-muted)">{person.name}</span>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-(--s-line-soft) pt-2.5">
          <Rating {...rating} />
          {price && <span className="text-[13px] font-bold text-(--s-ink)">{price}</span>}
        </div>
      </div>
    </Card>
  );
}
