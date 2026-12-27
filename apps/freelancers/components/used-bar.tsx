import { Plus } from "lucide-react";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";

/** Above a list: how much of the limit is used, and the button to add one while there is room. */
export function UsedBar({ used, full, href, add }: { used: string; /** What to say once the limit is reached, else null. */ full: string | null; href: string; add: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] font-semibold text-(--s-muted)">
        {used}
        {full && <span className="block text-xs font-normal text-(--s-subtle)">{full}</span>}
      </p>
      {!full && (
        <Button asChild className="max-[600px]:w-full">
          <Link href={href}>
            <Plus aria-hidden />
            {add}
          </Link>
        </Button>
      )}
    </div>
  );
}
