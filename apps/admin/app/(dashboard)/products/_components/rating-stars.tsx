import { Star } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";

/** Five stars; a part of one shows faded. */
export function RatingStars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`${Number(rating.toFixed(1))} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={cn("size-4", i < rating ? "fill-accent text-accent" : "text-faint", i < rating && i + 1 > rating && "opacity-50")} aria-hidden />
      ))}
    </span>
  );
}
