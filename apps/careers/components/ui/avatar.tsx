import { cn } from "@workspace/ui/lib/utils";

/** The first letter of a name. Decorative: the name is always beside it. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-[13px] font-bold text-primary-ink", className)}>
      {[...name.trim()][0]?.toUpperCase()}
    </span>
  );
}
