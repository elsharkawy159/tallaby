"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@workspace/ui/lib/utils";
import { Button } from "@workspace/ui/components/button";
import { Badge } from "@workspace/ui/components/badge";
import { ScrollArea } from "@workspace/ui/components/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { EntityAvatar } from "../entity/entity-avatar";
import type { TodoCounts } from "@workspace/lib/admin";
import type { TodayCounts } from "@workspace/lib/notifications";
import type { AdminRole } from "@/lib/auth/middleware-types";
import type { SidebarProps, SidebarUser } from "./sidebar.types";
import { SIDEBAR_COUNT_BADGE_CLASS } from "./sidebar.types";
import { useMobileNav } from "./mobile-nav";
import { useLiveNotifications } from "./notifications-live.client";
import {
  NOTIFICATIONS_KEY,
  PINNED_SECTION_KEY,
  activePage,
  linkCount,
  linkHref,
  linkToday,
  sectionCount,
  sectionToday,
  visibleSections,
  type SidebarLink,
} from "./sidebar.config";
import { useSidebarGroups } from "./sidebar-groups.client";

/** Radix lays its content out as a table, which a long row widens past the menu: its badge was cut off. */
const MENU_SCROLL_CLASS = "min-h-0 flex-1 pe-0 [&>[data-slot=scroll-area-viewport]>div]:block!";

interface MenuNumbers {
  counts: TodoCounts;
  today: TodayCounts | null;
  unread: number;
}

export default function Sidebar({ counts, today: loaded, user, role }: SidebarProps) {
  const { feed } = useLiveNotifications();
  const numbers: MenuNumbers = { counts, today: feed?.today ?? loaded, unread: feed?.unreadCount ?? 0 };
  const [expanded, setExpanded] = useState(true);
  const { open, setOpen } = useMobileNav();

  return (
    <>
      {/* Desktop / tablet sidebar */}
      <div
        className={cn(
          "hidden h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-300 lg:flex",
          expanded ? "w-64" : "w-16",
        )}
      >
        <div className="flex items-center justify-between border-b border-sidebar-border p-4 py-3.5">
          {expanded ? (
            <p className="truncate text-lg font-bold text-primary">Tallaby Admin</p>
          ) : (
            <p className="mx-auto text-xl font-bold text-primary">T</p>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            aria-label={expanded ? "Collapse the menu" : "Expand the menu"}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </Button>
        </div>
        <ScrollArea className={MENU_SCROLL_CLASS}>
          <SidebarNav role={role} numbers={numbers} expanded={expanded} />
        </ScrollArea>
        <SidebarFooter expanded={expanded} user={user} />
      </div>

      {/* Mobile drawer */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="w-72 max-w-[85vw] gap-0 bg-sidebar p-0 text-sidebar-foreground lg:hidden"
        >
          <SheetHeader className="border-b border-sidebar-border p-4">
            <SheetTitle className="text-lg font-bold text-primary">
              Tallaby Admin
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className={MENU_SCROLL_CLASS}>
            <SidebarNav role={role} numbers={numbers} expanded />
          </ScrollArea>
          <SidebarFooter expanded user={user} />
        </SheetContent>
      </Sheet>
    </>
  );
}

function SidebarNav({
  role,
  numbers,
  expanded,
}: {
  role: AdminRole;
  numbers: MenuNumbers;
  expanded: boolean;
}) {
  const sections = visibleSections(role);
  const pathname = usePathname();
  const active = activePage(pathname);
  const current = active?.link.key ?? null;
  const activeKey = active?.section.key ?? null;
  const groups = useSidebarGroups(activeKey);

  // The collapsed icon rail stays flat: every icon, groups split by a rule.
  if (!expanded) {
    return (
      <nav className="p-2" aria-label="Admin">
        {sections.map((section, index) => (
          <div key={section.key}>
            {index > 0 && <div className="mx-2 my-2 h-px bg-sidebar-border" />}
            <LinkList links={section.links} numbers={numbers} current={current} expanded={false} />
          </div>
        ))}
      </nav>
    );
  }

  return (
    <nav className="space-y-1 p-2" aria-label="Admin">
      {sections.map((section) => {
        if (section.key === PINNED_SECTION_KEY) {
          return (
            <div key={section.key} className="pb-1">
              <LinkList links={section.links} numbers={numbers} current={current} expanded />
            </div>
          );
        }
        const open = groups.isOpen(section.key);
        const holdsActive = section.key === activeKey;
        const total = sectionCount(section, numbers.counts);
        return (
          <Collapsible
            key={section.key}
            open={open}
            onOpenChange={(next) => groups.setOpen(section.key, next)}
          >
            <CollapsibleTrigger
              className={cn(
                "group/trigger flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-start text-[13px] font-medium",
                "text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground",
                "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                holdsActive && !open && "text-primary-ink",
              )}
            >
              <ChevronDown
                className="size-3.5 shrink-0 -rotate-90 transition-transform duration-200 group-data-[state=open]/trigger:rotate-0 motion-reduce:transition-none rtl:rotate-90"
                aria-hidden
              />
              <span className="flex-1 truncate">{section.title}</span>
              {!open && holdsActive ? (
                <span className="size-1.5 rounded-full bg-primary" aria-label="Current page is in this group" />
              ) : null}
              {!open && <NewToday count={sectionToday(section, numbers.today)} />}
              {!open && total > 0 ? (
                <Badge variant="secondary" className={SIDEBAR_COUNT_BADGE_CLASS}>
                  {total.toLocaleString()}
                </Badge>
              ) : null}
            </CollapsibleTrigger>
            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
              <div className="ms-[1.15rem] mt-0.5 mb-1 border-s border-sidebar-border ps-1.5">
                <LinkList links={section.links} numbers={numbers} current={current} expanded />
              </div>
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </nav>
  );
}

/** "+4": how many came today. */
function NewToday({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span className={cn("ml-2 text-xs text-success tabular-nums", className)} title={`${count.toLocaleString()} new today`}>
      +{count.toLocaleString()}
      <span className="sr-only"> new today</span>
    </span>
  );
}

function LinkList({
  links,
  numbers,
  current,
  expanded,
}: {
  links: SidebarLink[];
  numbers: MenuNumbers;
  current: string | null;
  expanded: boolean;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {links.map((link) => {
        const active = current === link.key;
        const unread = link.key === NOTIFICATIONS_KEY;
        const count = unread ? numbers.unread : linkCount(link, numbers.counts);
        const what = unread ? "unread" : "waiting on the team";
        const fresh = linkToday(link, numbers.today);
        return (
          <li key={link.key}>
            <Link
              href={linkHref(link)}
              title={expanded ? undefined : link.title}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center rounded-md px-3 py-2 text-sm",
                "transition-colors hover:bg-sidebar-accent",
                "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                expanded && "justify-between",
                active &&
                  "bg-primary font-medium text-primary-foreground hover:bg-primary [--s-whatsapp:currentColor] [&_svg]:text-primary-foreground",
              )}
            >
              <span className="flex min-w-0 items-center">
                <link.icon
                  className={cn(
                    "size-[18px] shrink-0 text-muted-foreground",
                    expanded ? "me-2.5" : "mx-auto",
                  )}
                />
                {expanded && <span className="truncate">{link.title}</span>}
              </span>
              {expanded ? (
                <span className="flex shrink-0 items-center">
                  <NewToday count={fresh} className={active ? "text-primary-foreground" : undefined} />
                  {count > 0 && (
                    <Badge variant="secondary" className={SIDEBAR_COUNT_BADGE_CLASS} title={`${count.toLocaleString()} ${what}`}>
                      {count.toLocaleString()}
                      <span className="sr-only"> {what}</span>
                    </Badge>
                  )}
                </span>
              ) : (
                count > 0 && (
                  <span className="absolute top-1 right-1 size-2 rounded-full bg-destructive" aria-label={`${count} ${what}`} />
                )
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SidebarFooter({ expanded, user }: { expanded: boolean; user: SidebarUser }) {
  return (
    <div className="border-t border-sidebar-border p-4">
      <div className="flex items-center" title={expanded ? undefined : user.email}>
        <EntityAvatar name={user.name || "Admin"} seed={user.email} size="sm" className="size-8" />
        {expanded && (
          <div className="ms-3 min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        )}
      </div>
    </div>
  );
}
