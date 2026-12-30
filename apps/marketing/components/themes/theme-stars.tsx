import { Star } from "lucide-react";
import type { ThemeRating } from "@workspace/lib/theme-reviews";
import { cn } from "@workspace/ui/lib/utils";

/** "★ 4.7 (12)". `label` says it in words. */
export function ThemeStars({ rating, label, className }: { rating: ThemeRating; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cn("inline-flex items-center gap-1 font-semibold whitespace-nowrap text-ink-900", className)}>
      <Star aria-hidden className="size-[1em] fill-amber-400 text-amber-400" />
      <span aria-hidden dir="ltr">
        {rating.average} <span className="font-normal text-ink-500">({rating.count})</span>
      </span>
    </span>
  );
}
