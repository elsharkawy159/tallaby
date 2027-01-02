"use client";

import { ArrowUpRight, BookOpen, Ellipsis } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { SalesRole } from "@workspace/lib/sales";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { MENU, MENU_ITEM } from "./menu.lib";
import { bottomMenu, guideUrl, isActiveLink, NAV, teamNav, type NavItem } from "./nav.lib";

export type Side = "partner" | "team";

/** Whose menu: an employee's, by their role. Without one it is the partners'. */
type Whose = { role?: SalesRole };

function useMenu({ role }: Whose): { label: string; items: (NavItem & { text: string; active: boolean })[] } {
  const pathname = usePathname();
  const t = useTranslations(role ? "team.nav" : "nav");
  const items: NavItem[] = role ? teamNav(role) : NAV;
  return { label: t("label"), items: items.map((item) => ({ ...item, text: t(item.key), active: isActiveLink(item.href, pathname, item.exact) })) };
}

const ROW =
  "flex min-h-(--s-h-nav) w-full items-center gap-[11px] rounded-xl px-3 py-[5px] text-[12.5px] font-medium text-(--s-text) no-underline transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)";
const ROW_ACTIVE = "bg-primary font-bold text-primary-foreground hover:bg-primary hover:text-primary-foreground";

export function SidebarNav(whose: Whose) {
  const { label, items } = useMenu(whose);
  return (
    <nav aria-label={label} className="flex-1 overflow-y-auto px-3 py-2">
      <ul className="flex flex-col gap-1">
        {items.map(({ key, href, icon: Icon, text, active }) => {
          return (
            <li key={key}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn(ROW, active && ROW_ACTIVE)}>
                <Icon aria-hidden className="size-[17px] shrink-0" />
                <span className="min-w-0 truncate">{text}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** At the foot of the sidebar, in a new tab. On phones it is in the account menu: the bottom bar has no room. */
export function GuideLink() {
  const t = useTranslations("common");
  return (
    <div className="shrink-0 border-t border-(--s-line) px-3 py-2">
      <a href={guideUrl(useLocale())} target="_blank" rel="noopener" className={ROW}>
        <BookOpen aria-hidden className="size-[17px] shrink-0" />
        <span className="min-w-0 truncate">{t("guide")}</span>
        <ArrowUpRight aria-hidden className="ms-auto size-3.5 shrink-0 text-(--s-subtle) rtl:-scale-x-100" />
      </a>
    </div>
  );
}

const PLACE = "flex h-[58px] w-full flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-tight max-[340px]:text-[9px] text-(--s-subtle) no-underline";

/** Phones and tablets: the same places, at the bottom. Those without room are behind "More". */
export function BottomNav(whose: Whose) {
  const { label, items } = useMenu(whose);
  const { places, more } = bottomMenu(items);
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-(--s-line) bg-(--s-surface) pb-[env(safe-area-inset-bottom)] min-[1021px]:hidden print:hidden"
    >
      <ul className="mx-auto grid max-w-[640px] auto-cols-fr grid-flow-col">
        {places.map(({ key, href, icon: Icon, text, active }) => {
          return (
            <li key={key} className="min-w-0">
              <Link href={href} aria-current={active ? "page" : undefined} className={cn(PLACE, active && "text-(--s-link)")}>
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className="max-w-full truncate">{text}</span>
              </Link>
            </li>
          );
        })}
        {more.length > 0 && (
          <li className="min-w-0">
            <More items={more} />
          </li>
        )}
      </ul>
    </nav>
  );
}

/** Marked when the page is one of those behind it. Closing it gives the focus back to the button. */
function More({ items }: { items: ReturnType<typeof useMenu>["items"] }) {
  const t = useTranslations("team.nav");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-current={items.some(({ active }) => active) ? "true" : undefined} className={cn(PLACE, "cursor-pointer aria-[current]:text-(--s-link) data-[state=open]:text-(--s-ink)")}>
        <Ellipsis aria-hidden className="size-5 shrink-0" />
        <span className="max-w-full truncate">{t("more")}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end" sideOffset={8} collisionPadding={8} className={cn(MENU, "w-52")}>
        {items.map(({ key, href, icon: Icon, text, active }) => (
          <DropdownMenuItem key={key} asChild className={cn(MENU_ITEM, active && "bg-(--s-hover) font-bold text-(--s-ink)")}>
            <Link href={href} aria-current={active ? "page" : undefined}>
              <Icon aria-hidden />
              {text}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
