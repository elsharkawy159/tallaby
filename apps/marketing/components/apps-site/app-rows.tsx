import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { isOpen, type AppListItem } from "@/lib/apps-site/apps-catalog";
import { appPath, appsPath } from "@/lib/apps-site/apps-urls.lib";
import { AppLogo } from "./app-logo";
import { AppRow } from "./app-row";

/** Apps in columns: tile, name and one sentence, the whole row a link. */
export async function AppRows({ apps, className }: { apps: readonly AppListItem[]; className?: string }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("apps.list")]);
  return (
    <ul className={cn("grid gap-x-8 gap-y-1 min-[641px]:grid-cols-2", className)}>
      {apps.map((app) => (
        <li key={app.id}>
          <AppRow href={appsPath(locale, appPath(app.slug))} name={app.name} summary={app.summary} soon={isOpen(app) ? null : t("soon")} logo={<AppLogo id={app.id} />} />
        </li>
      ))}
    </ul>
  );
}

/** A section's title with the way to all of it. */
export async function AppsSectionHeading({ title, body, href, label }: { title: string; body?: string; href?: string; label?: string }) {
  const locale = await getLocale();
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
      <div>
        <h2 className="text-[clamp(24px,3vw,32px)] leading-[1.35] font-bold text-balance text-ink-900 en:leading-[1.2] en:tracking-[-0.015em]">{title}</h2>
        {body ? <p className="mt-1 text-[16px] leading-[1.75] text-pretty text-ink-600">{body}</p> : null}
      </div>
      {href && label ? (
        <Link href={appsPath(locale, href)} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-ink-brand underline-offset-4 hover:underline">
          {label}
          <ForwardArrow />
        </Link>
      ) : null}
    </div>
  );
}
