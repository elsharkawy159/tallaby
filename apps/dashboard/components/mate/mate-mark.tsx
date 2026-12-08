import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** Tallaby Mate's mark: the AI spark on the dashboard's solid teal, as in the launcher. */
export function MateMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-[30%] bg-(--s-solid) text-(--s-solid-fg)", className)}>
      <Sparkles className="size-[52%]" strokeWidth={2} />
    </span>
  );
}
