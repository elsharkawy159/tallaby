import { Check, Code, Link2, Package, Palette, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { SETUP_STEPS, type SetupStep } from "@/lib/setup-step.lib";

const ICONS: Record<SetupStep, LucideIcon> = { link: Link2, found: Package, look: Palette, install: Code };

/** The setup as one track. `site`: once there is one, its steps can be opened in any order; the last two need something to answer from. */
export async function Steps({ now, site }: { now: SetupStep; site?: { siteId: string; ready: boolean } }) {
  const t = await getTranslations("setup.steps");
  const at = SETUP_STEPS.indexOf(now);
  const hrefOf = (step: SetupStep) => (!site || step === "link" ? null : step === "found" ? `/start/${site.siteId}` : site.ready ? `/start/${site.siteId}/${step}` : null);
  return (
    <nav aria-label={t("label")} className="mx-auto w-full max-w-[640px]">
      <ol className="flex">
        {SETUP_STEPS.map((step, index) => {
          const href = index === at ? null : hrefOf(step);
          const Icon = index < at ? Check : ICONS[step];
          const label = (
            <>
              <span
                className={cn(
                  "relative grid size-11 shrink-0 place-items-center rounded-full border-2 transition-colors [&_svg]:size-[18px]",
                  index === at ? "border-(--s-solid) bg-(--s-solid) text-(--s-solid-fg) shadow-[0_0_0_5px_var(--s-focus-soft)]" : index < at ? "border-success bg-success-soft text-success" : "border-(--s-field) bg-(--s-surface) text-(--s-faint)",
                  href && "group-hover:border-(--s-primary)",
                )}
              >
                <Icon aria-hidden />
              </span>
              <span className={cn("max-w-full truncate text-[12.5px] max-[420px]:text-[11px]", index === at ? "font-bold text-(--s-ink)" : "font-semibold text-(--s-muted)", href && "text-(--s-link) group-hover:underline")}>{t(step)}</span>
            </>
          );
          const look = "group flex w-full min-w-0 flex-col items-center gap-2 text-center";
          return (
            <li key={step} aria-current={index === at ? "step" : undefined} className="relative flex min-w-0 flex-1">
              {/* The line from the step before, done or not. */}
              {index > 0 && <span aria-hidden className={cn("absolute end-[calc(50%+28px)] top-[21px] h-0.5 w-[calc(100%-56px)] rounded-full", index <= at ? "bg-success" : "bg-(--s-field)")} />}
              {href ? (
                <Link href={href} className={look}>
                  {label}
                </Link>
              ) : (
                <span className={look}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
