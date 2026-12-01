import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";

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
 * with sub-categories opens a panel listing two levels on hover or keyboard
 * focus. CSS only (a server component, no menu script), and every link is in
 * the server HTML (audit H6, L1); panel links are not prefetched (the
 * department link is).
 */
export function SouqDepartmentBar({
  departments,
  label,
  viewAllTemplate,
}: {
  departments: SouqDepartment[];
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
      <ul className="mx-auto hidden max-w-7xl flex-wrap px-4 md:flex">
        {departments.map((d) => (
          <li key={d.id} className="group relative">
            <Link
              href={d.href}
              className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition hover:bg-muted group-focus-within:bg-muted"
            >
              {d.label}
              {d.children.length > 0 ? (
                <ChevronDownIcon
                  className="size-3 transition group-hover:rotate-180 group-focus-within:rotate-180"
                  aria-hidden
                />
              ) : null}
            </Link>
            {d.children.length > 0 ? (
              <div className="absolute start-0 top-full z-50 hidden pt-1 group-hover:block group-focus-within:block">
                <div className="grid w-[40rem] grid-cols-3 gap-4 rounded-md border bg-popover p-3 text-popover-foreground shadow-md">
                  <Link href={d.href} prefetch={false} className="col-span-3 text-sm font-semibold text-primary">
                    {viewAllTemplate.replace("{name}", d.label)}
                  </Link>
                  {d.children.map((c) => (
                    <div key={c.id} className="space-y-1">
                      <Link href={c.href} prefetch={false} className="block px-2 text-sm font-semibold hover:text-primary">
                        {c.label}
                      </Link>
                      {c.children.map((g) => (
                        <Link key={g.id} href={g.href} prefetch={false} className={linkClass}>
                          {g.label}
                        </Link>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </nav>
  );
}
