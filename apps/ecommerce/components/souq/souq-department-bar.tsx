import Link from "next/link";
import type { SouqNavItem } from "@/lib/souq/souq-departments.lib";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { SouqDepartmentRow } from "./souq-department-row.client";
import { SouqMegaMenu } from "./souq-mega-menu.client";

/**
 * md+: the deep-teal department row under the header (design proposal §3, P1):
 * "كل الأقسام" (mega menu), "العروض", then the departments by product count on
 * one line, the rest under "المزيد". Phones use the drawer and bottom nav
 * instead. The mega menu's sub-category columns are rendered here on the
 * server (every link in the HTML, audit H6/L1; not prefetched).
 */
export function SouqDepartmentBar({
  departments,
  locale,
  labels,
}: {
  departments: SouqNavItem[];
  locale: SouqLocale;
  labels: { nav: string; all: string; deals: string; more: string; viewAll: (name: string) => string };
}) {
  if (departments.length === 0) return null;

  const panels: Record<string, React.ReactNode> = {};
  for (const d of departments) {
    panels[d.id] = (
      <div className="space-y-4">
        <Link href={d.href} prefetch={false} className="text-base font-bold text-(--souq-ink) hover:text-(--souq-brand)">
          {d.label}
        </Link>
        {d.children.length > 0 ? (
          <div className="columns-2 gap-8 xl:columns-3">
            {d.children.map((c) => (
              <div key={c.id} className="mb-4 break-inside-avoid space-y-1">
                <Link
                  href={c.href}
                  prefetch={false}
                  className="souq-nav-head"
                >
                  {c.label}
                </Link>
                {c.children.map((g) => (
                  <Link
                    key={g.id}
                    href={g.href}
                    prefetch={false}
                    className="souq-nav-sub"
                  >
                    {g.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        ) : null}
        <Link
          href={d.href}
          prefetch={false}
          className="inline-flex h-9 items-center rounded-lg border border-(--souq-line) px-4 text-sm font-semibold text-(--souq-brand) hover:border-(--souq-brand)"
        >
          {labels.viewAll(d.label)}
        </Link>
      </div>
    );
  }

  return (
    <nav aria-label={labels.nav} className="relative hidden bg-(--souq-brand-deep) md:block">
      <div className="mx-auto flex h-10 max-w-[1440px] items-center px-6">
        <SouqMegaMenu
          label={labels.all}
          departments={departments.map(({ id, label, href, count }) => ({ id, label, href, count }))}
          panels={panels}
        />
        <Link
          href={souqHref(locale, "/deals")}
          className="shrink-0 px-3 text-[13px] leading-10 font-bold whitespace-nowrap text-(--souq-deal) hover:bg-white/5"
        >
          {labels.deals}
        </Link>
        <SouqDepartmentRow
          items={departments.map(({ id, label, href }) => ({ id, label, href }))}
          moreLabel={labels.more}
        />
      </div>
    </nav>
  );
}
