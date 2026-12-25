import Link from "next/link";
import { cn } from "@workspace/ui/lib/utils";
import { TabStrip } from "./tab-strip.client";

export interface UrlTab {
  key: string;
  label: string;
  /** Small number shown after the label (open items, errors). Hidden when 0 or absent. */
  count?: number;
  /** The count is a problem (errors): shown in red. */
  alert?: boolean;
  /** Its own address, for tabs that are pages (Tallaby Pay); otherwise `?param=key` on `baseHref`. */
  href?: string;
}

/**
 * Tabs that are plain links (`?tab=key`), rendered on the server. The page
 * reads `tab` from searchParams and only loads the active tab's data, so a
 * tab nobody opens costs nothing (docs/admin-saas.md §4.1).
 */
export function UrlTabs({
  tabs,
  active,
  baseHref,
  param = "tab",
  keep,
}: {
  tabs: UrlTab[];
  active: string;
  baseHref: string;
  param?: string;
  /** Other query params to carry over (filters). */
  keep?: Record<string, string | null | undefined>;
}) {
  const href = (key: string) => {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(keep ?? {})) if (value) query.set(name, value);
    if (key !== tabs[0]?.key) query.set(param, key);
    const qs = query.toString();
    return qs ? `${baseHref}?${qs}` : baseHref;
  };

  return (
    <TabStrip active={active}>
      <ul className="flex min-w-max gap-1 border-b px-1">
        {tabs.map((tab) => {
          const isActive = tab.key === active;
          return (
            <li key={tab.key}>
              <Link
                href={tab.href ?? href(tab.key)}
                scroll={false}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "border-primary bg-primary-soft font-semibold text-primary-ink"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
                {tab.count ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs tabular-nums",
                      tab.alert ? "bg-destructive-soft text-destructive-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {tab.count.toLocaleString()}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </TabStrip>
  );
}

/** The active tab key from a raw searchParams value, falling back to the first tab. */
export function pickTab<T extends string>(value: string | string[] | undefined, keys: readonly T[]): T {
  const raw = Array.isArray(value) ? value[0] : value;
  return (keys as readonly string[]).includes(raw ?? "") ? (raw as T) : keys[0]!;
}
