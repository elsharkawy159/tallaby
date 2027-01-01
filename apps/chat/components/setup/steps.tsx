import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { SETUP_STEPS, type SetupStep } from "@/lib/setup-step.lib";

/** `site`: once there is one, its steps can be opened in any order; the last two need something to answer from. */
export async function Steps({ now, site }: { now: SetupStep; site?: { siteId: string; ready: boolean } }) {
  const t = await getTranslations("setup.steps");
  const at = SETUP_STEPS.indexOf(now);
  const hrefOf = (step: SetupStep) => (!site || step === "link" ? null : step === "found" ? `/start/${site.siteId}` : site.ready ? `/start/${site.siteId}/${step}` : null);
  return (
    <nav aria-label={t("label")}>
      <ol className="flex gap-1.5">
        {SETUP_STEPS.map((step, index) => {
          const href = index === at ? null : hrefOf(step);
          const label = (
            <>
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", index === at ? "bg-(--s-solid) text-(--s-solid-fg)" : index < at ? "bg-success-soft text-success" : "bg-(--s-fill) text-(--s-muted)")}>{index < at ? <Check aria-hidden className="size-3.5" /> : index + 1}</span>
              <span className="truncate max-[560px]:text-[11px]">{t(step)}</span>
            </>
          );
          const look = "flex min-h-11 min-w-0 flex-1 items-center gap-2 text-[13px] font-semibold max-[560px]:flex-col max-[560px]:gap-1 max-[560px]:text-center";
          return (
            <li key={step} aria-current={index === at ? "step" : undefined} className="flex min-w-0 flex-1">
              {href ? (
                <Link href={href} className={cn(look, "text-(--s-link) hover:underline")}>
                  {label}
                </Link>
              ) : (
                <span className={cn(look, index === at ? "text-(--s-ink)" : "text-(--s-muted)")}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
