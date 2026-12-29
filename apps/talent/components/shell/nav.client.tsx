"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { switchSide } from "@/actions/hiring";
import { Segmented } from "@/components/ui/segmented.client";
import { sideOfPage, type Side, type Sides } from "@/lib/side.lib";
import { useUnread } from "@/lib/unread.client";
import { BOTTOM_NAV, isActiveLink, SIDEBAR, TOP_NAV, type NavKey } from "./nav.lib";

/** What the person has, and which side they picked last. */
type Shown = { sides: Sides; side: Side };

const ROW =
  "flex min-h-(--s-h-nav) w-full items-center gap-[11px] rounded-xl px-3 py-[5px] text-[12.5px] font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)";
const ROW_ACTIVE = "bg-primary font-bold text-primary-foreground hover:bg-primary hover:text-primary-foreground";

/** Between offering services and hiring, for people who do both. Someone with one side is offered the other. */
export function SideSwitch({ sides, side }: Shown) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [pending, start] = useTransition();
  if (!sides.work || !sides.hire) {
    const other = sides.work ? "hire" : "work";
    return (
      <Link href={`/welcome?as=${other}`} className="inline-flex min-h-9 items-center px-2.5 text-[12.5px] font-semibold text-(--s-link) hover:underline">
        {t(`add.${other}`)}
      </Link>
    );
  }
  return (
    <Segmented
      label={t("side")}
      disabled={pending}
      value={sideOfPage(pathname, sides, side)}
      options={[
        { value: "work", label: t("work") },
        { value: "hire", label: t("hire") },
      ]}
      onChange={(next) => start(() => switchSide(next))}
    />
  );
}

/** How many are new, beside Messages and Notifications. */
function NewCount({ of, className }: { of: NavKey; className?: string }) {
  const t = useTranslations("nav");
  const unread = useUnread();
  const count = of === "messages" || of === "notifications" ? unread[of] : 0;
  if (count === 0) return null;
  return (
    <span className={cn("grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10.5px] leading-none font-bold text-accent-foreground", className)}>
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{t("unread", { count })}</span>
    </span>
  );
}

export function SidebarNav({ sides, side }: Shown) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-2.5">
      {SIDEBAR[sideOfPage(pathname, sides, side)].map(({ title, links }) => (
        <div key={title}>
          <h2 className="px-3 pb-1.5 text-[11px] font-semibold text-(--s-faint)">{t(title)}</h2>
          <ul className="flex flex-col gap-0.5">
            {links.map(({ key, href, icon: Icon }) => {
              const active = isActiveLink(href, pathname);
              return (
                <li key={key}>
                  <Link href={href} aria-current={active ? "page" : undefined} className={cn(ROW, active && ROW_ACTIVE)}>
                    <Icon aria-hidden className={cn("size-[18px] shrink-0 text-(--s-subtle)", active && "text-current")} />
                    <span className="min-w-0 truncate">{t(key)}</span>
                    <NewCount of={key} className="ms-auto" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Names that fit a fifth of a small phone. */
const SHORT = { jobs: "jobsShort", proposals: "proposalsShort", portfolio: "portfolioShort", profile: "profileShort", browseServices: "services", browseFreelancers: "browseFreelancersShort" } as const;

/** Phones and tablets: the same places, at the bottom. */
export function BottomNav({ sides, side }: Shown) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const links = BOTTOM_NAV[sideOfPage(pathname, sides, side)];
  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-(--s-line) bg-(--s-surface) pb-[env(safe-area-inset-bottom)] min-[1021px]:hidden"
    >
      <ul className="mx-auto grid max-w-[640px] auto-cols-fr grid-flow-col">
        {links.map(({ key, href, icon: Icon }) => {
          const active = isActiveLink(href, pathname);
          return (
            <li key={key} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-[58px] flex-col items-center justify-center gap-1 px-0.5 text-[10.5px] font-semibold text-(--s-subtle) no-underline", active && "text-(--s-link)")}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className="max-w-full truncate">{t(key in SHORT ? SHORT[key as keyof typeof SHORT] : key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Messages, notifications and settings in the phone's top bar. */
export function TopLinks() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return TOP_NAV.map(({ key, href, icon: Icon }) => {
    const active = isActiveLink(href, pathname);
    return (
      <Link
        key={key}
        href={href}
        title={t(key)}
        aria-current={active ? "page" : undefined}
        className={cn("relative grid size-11 place-items-center rounded-[11px] text-(--s-muted) transition-colors hover:bg-(--s-hover) hover:text-(--s-ink)", active && "text-(--s-link)")}
      >
        <Icon aria-hidden className="size-5" />
        <span className="sr-only">{t(key)}</span>
        <NewCount of={key} className="absolute end-0.5 top-0.5" />
      </Link>
    );
  });
}
