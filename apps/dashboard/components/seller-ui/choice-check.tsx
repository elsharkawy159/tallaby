import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The checkmark of the picked card in a group of choices (owner, 2026-12-03).
 * Put it inside the card, which must be `relative`: top end corner by default,
 * or `middle` for a one-line card. The card itself says "checked" to screen
 * readers, so this is decoration.
 */
export function ChoiceCheck({ selected, middle = false, className }: { selected: boolean; middle?: boolean; className?: string }) {
  if (!selected) return null;
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute grid size-[18px] place-items-center rounded-full bg-(--s-primary) text-(--s-solid-fg)",
        middle ? "end-3 top-1/2 -translate-y-1/2" : "end-1.5 top-1.5",
        className,
      )}
    >
      <Check className="size-3" strokeWidth={3} />
    </span>
  );
}
