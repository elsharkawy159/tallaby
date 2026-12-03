"use client";

import { useScrollSpy } from "@/components/marketing/site/use-scroll-spy.client";
import type { DocsHeading } from "@/lib/docs/docs-markdown.server";

/** "On this page": the headings, with the one being read marked. */
export function DocsToc({ title, headings }: { title: string; headings: DocsHeading[] }) {
  const active = useScrollSpy(
    headings.map((heading) => heading.id),
    120,
  );
  return (
    <nav aria-label={title}>
      <p className="mb-2 text-[13px] font-bold text-ink-900">{title}</p>
      <ul className="grid gap-0.5 text-[13px] leading-[1.6]">
        {headings.map((heading) => (
          <li key={heading.id} className={heading.level > 2 ? "ps-3.5" : undefined}>
            <a
              href={`#${heading.id}`}
              aria-current={active === heading.id ? "location" : undefined}
              className="block py-0.5 text-ink-500 [overflow-wrap:anywhere] hover:text-ink-900 aria-[current=location]:font-semibold aria-[current=location]:text-ink-900"
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
