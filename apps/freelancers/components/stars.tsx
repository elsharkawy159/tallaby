import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";

/** One seller's stars, out of five. */
export function Stars({ value }: { value: number }) {
  const t = useTranslations("overview");
  return (
    <span role="img" aria-label={t("stars", { count: value })} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} aria-hidden className={cn("size-3.5", star <= value ? "fill-accent text-accent" : "fill-(--s-field) text-(--s-field)")} />
      ))}
    </span>
  );
}
