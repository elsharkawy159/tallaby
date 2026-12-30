import { Check, HelpCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import type { Matches } from "@workspace/lib/careers";

/** "3 of 4": how many preferred answers were given. A fact about the answers, never a verdict. */
export function MatchCount({ matches, short = false }: { matches: Matches; /** Under a heading that already says what is counted. */ short?: boolean }) {
  const t = useTranslations("team.matches");
  return <span className="whitespace-nowrap">{t(short ? "count" : "summary", { yes: matches.filter(({ result }) => result === "yes").length, all: matches.length })}</span>;
}

const ICONS = { yes: Check, no: X, unknown: HelpCircle };

export function MatchIcon({ result }: { result: Matches[number]["result"] }) {
  const t = useTranslations("team.matches");
  const Icon = ICONS[result];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-semibold", result === "yes" ? "text-success" : "text-(--s-subtle)")}>
      <Icon aria-hidden className="size-3.5" />
      {t(result)}
    </span>
  );
}
