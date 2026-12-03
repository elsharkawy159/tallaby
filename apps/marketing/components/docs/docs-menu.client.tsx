"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { DocsMenuArea, DocsMenuSection } from "@/lib/docs/docs-page-data.server";
import { docsPath } from "@/lib/docs/docs-urls.lib";
import { DASHBOARD_URL } from "@/lib/marketing/site.lib";

/**
 * The current page as "/section/slug" or "/section", "/" on the home page. Route params, not
 * usePathname: the proxy rewrites docs addresses, so a prerendered pathname
 * would not match the browser's.
 */
export function useDocsPath(): string {
  const { section, slug } = useParams<{ section?: string; slug?: string }>();
  if (!section) return "/";
  return slug ? `/${section}/${slug}` : `/${section}`;
}

const PAGE_LINK =
  "-ms-px block border-s-2 border-transparent py-1 ps-3 pe-2 text-[13.5px] leading-[1.6] text-ink-600 hover:border-line-strong hover:text-ink-900 max-lg:py-2 max-lg:text-[15px] " +
  "aria-[current=page]:border-amber-600 aria-[current=page]:font-semibold aria-[current=page]:text-ink-900";

/** One section: its own page, and a button that shows its pages. The current section starts open, the others closed. */
function DocsMenuSectionItem({ section, onNavigate }: { section: DocsMenuSection; onNavigate?: () => void }) {
  const t = useTranslations("docs.nav");
  const locale = useLocale();
  const current = useDocsPath();
  const here = current === `/${section.id}` || current.startsWith(`/${section.id}/`);
  const [open, setOpen] = React.useState(here);
  const listId = React.useId();

  return (
    <li>
      <div className="flex items-center rounded-lg hover:bg-tint">
        <Link
          href={docsPath(locale, `/${section.id}`)}
          prefetch={false}
          onClick={onNavigate}
          aria-current={current === `/${section.id}` ? "page" : undefined}
          className={`min-w-0 flex-1 py-1.5 ps-2 text-[14px] leading-[1.6] hover:text-ink-900 max-lg:py-2.5 max-lg:text-[15.5px] ${here ? "font-bold text-ink-900" : "font-medium text-ink-700"}`}
        >
          {section.title}
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={t("expand", { section: section.title })}
          onClick={() => setOpen(!open)}
          className="grid size-8 flex-none place-items-center rounded-lg text-ink-500 hover:text-ink-900 max-lg:size-11"
        >
          <ChevronDown className={`size-4 transition-transform duration-150 ${open ? "" : "-rotate-90 rtl:rotate-90"}`} aria-hidden />
        </button>
      </div>
      <div id={listId} hidden={!open} className="pt-0.5 pb-2.5 ps-2">
        {open
          ? section.groups.map((group) => (
              <div key={group.title ?? ""}>
                {group.title ? <p className="mt-2 mb-1 ps-3 text-[12.5px] font-semibold text-ink-500">{group.title}</p> : null}
                <ul className="border-s border-line">
                  {group.pages.map((page) => (
                    <li key={page.path}>
                      <Link href={docsPath(locale, page.path)} prefetch={false} onClick={onNavigate} aria-current={current === page.path ? "page" : undefined} className={PAGE_LINK}>
                        {page.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          : null}
      </div>
    </li>
  );
}

/** Every section under its area. The links don't prefetch: there are dozens on every page. */
function DocsMenuList({ menu, onNavigate }: { menu: DocsMenuArea[]; onNavigate?: () => void }) {
  // Moving to another section opens that one and closes the rest.
  const section = useDocsPath().split("/")[1];
  return (
    <div key={section} className="grid gap-5">
      {menu.map((area) => (
        <div key={area.id}>
          <h2 className="mb-1 ps-2 text-[12.5px] font-semibold text-ink-500">{area.title}</h2>
          <ul>
            {area.sections.map((item) => (
              <DocsMenuSectionItem key={item.id} section={item} onNavigate={onNavigate} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** The start-side menu on wide screens. */
export function DocsSidebar({ menu }: { menu: DocsMenuArea[] }) {
  const t = useTranslations("docs.nav");
  const ref = React.useRef<HTMLElement>(null);

  // A page far down the list opens with its own link in view (the menu scrolls on its own).
  React.useEffect(() => {
    const nav = ref.current;
    const link = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (nav && link && link.offsetTop > nav.clientHeight - 80) nav.scrollTop = link.offsetTop - nav.clientHeight / 2;
  }, []);

  return (
    <nav
      ref={ref}
      aria-label={t("label")}
      data-print="hide"
      className="sticky top-[60px] hidden h-[calc(100dvh-60px)] overflow-y-auto overscroll-contain border-e border-line py-7 pe-4 docs-scroll lg:block"
    >
      <DocsMenuList menu={menu} />
    </nav>
  );
}

/** The same menu in a drawer from the start side, below 1024px. A modal <dialog>: focus stays in, Escape closes. */
export function DocsDrawer({ menu }: { menu: DocsMenuArea[] }) {
  const t = useTranslations("docs.nav");
  const ref = React.useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();

  return (
    <>
      <button
        type="button"
        aria-label={t("open")}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
        className="-ms-2 grid size-10 flex-none place-items-center rounded-lg text-ink-900 hover:bg-tint lg:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </button>
      <dialog
        ref={ref}
        aria-label={t("label")}
        onClick={(event) => {
          if (event.target === ref.current) close();
        }}
        className="docs-drawer docs-scroll lg:hidden"
      >
        <div className="flex min-h-full flex-col gap-5 px-5 pb-6">
          <div className="sticky top-0 z-10 -mx-5 flex h-[60px] items-center justify-between border-b border-line bg-(--page) px-5">
            <span className="text-[15px] font-bold text-ink-900">{t("brand")}</span>
            <button type="button" aria-label={t("close")} onClick={close} className="-me-2 grid size-10 place-items-center rounded-lg text-ink-900 hover:bg-tint">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <nav aria-label={t("label")}>
            <DocsMenuList menu={menu} onNavigate={close} />
          </nav>
          <div className="mt-auto grid border-t border-line pt-3 text-[15px] font-semibold text-ink-900 [&_a]:py-2.5">
            <a href={DASHBOARD_URL}>{t("dashboard")}</a>
            <a href={`${DASHBOARD_URL}signup`}>{t("create")}</a>
          </div>
        </div>
      </dialog>
    </>
  );
}
