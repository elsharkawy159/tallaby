"use client";

import Link from "next/link";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@workspace/ui/components/navigation-menu";

/** A department with its link already resolved on the server (public fields only). */
export type SouqDepartment = {
  id: string;
  label: string;
  href: string;
  children: { id: string; label: string; href: string; children: { id: string; label: string; href: string }[] }[];
};

const linkClass = "block rounded-md px-2 py-1 text-sm text-foreground hover:bg-muted hover:text-primary";

/**
 * Phones: a sideways-scrolling row of department links. md+: each department
 * with sub-categories opens a hover/focus panel listing two levels.
 */
export function SouqDepartmentBar({
  departments,
  dir,
  label,
  viewAllTemplate,
}: {
  departments: SouqDepartment[];
  dir: "rtl" | "ltr";
  label: string;
  /** e.g. "All {name}"; `{name}` is replaced with the department name. */
  viewAllTemplate: string;
}) {
  if (departments.length === 0) return null;
  return (
    <nav aria-label={label} className="border-b bg-background">
      <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 md:hidden [scrollbar-width:none]">
        {departments.map((d) => (
          <li key={d.id} className="shrink-0">
            <Link href={d.href} className="block rounded-full px-3 py-1.5 text-sm whitespace-nowrap hover:bg-muted">
              {d.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mx-auto hidden max-w-7xl px-4 md:block">
        <NavigationMenu dir={dir} viewport={false} className="max-w-full justify-start">
          <NavigationMenuList className="flex-wrap justify-start gap-0">
            {departments.map((d) => (
              <NavigationMenuItem key={d.id}>
                {d.children.length === 0 ? (
                  <NavigationMenuLink asChild className="px-3 py-2 text-sm">
                    <Link href={d.href}>{d.label}</Link>
                  </NavigationMenuLink>
                ) : (
                  <>
                    <NavigationMenuTrigger className="h-auto bg-transparent px-3 py-2 text-sm">
                      {d.label}
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="grid w-[40rem] grid-cols-3 gap-4 p-3">
                        <Link href={d.href} className="col-span-3 text-sm font-semibold text-primary">
                          {viewAllTemplate.replace("{name}", d.label)}
                        </Link>
                        {d.children.map((c) => (
                          <div key={c.id} className="space-y-1">
                            <Link href={c.href} className="block px-2 text-sm font-semibold hover:text-primary">
                              {c.label}
                            </Link>
                            {c.children.map((g) => (
                              <Link key={g.id} href={g.href} className={linkClass}>
                                {g.label}
                              </Link>
                            ))}
                          </div>
                        ))}
                      </div>
                    </NavigationMenuContent>
                  </>
                )}
              </NavigationMenuItem>
            ))}
          </NavigationMenuList>
        </NavigationMenu>
      </div>
    </nav>
  );
}
