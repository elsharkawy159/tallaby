import Link from "next/link";

/** One app in a list. Shared by the server pages and the list with the search, so it takes its tile as a node. */
export function AppRow({ href, name, summary, soon, logo }: { href: string; name: string; summary: string; soon: string | null; logo: React.ReactNode }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="group -mx-3 flex h-full items-start gap-4 rounded-2xl px-3 py-3.5 outline-none hover:bg-tint hover:no-underline focus-visible:ring-[3px] focus-visible:ring-teal-500"
    >
      {logo}
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2.5 text-[16.5px] leading-[1.5] font-bold text-ink-900 underline-offset-4 group-hover:underline">
          <bdi>{name}</bdi>
          {soon ? <span className="rounded-full bg-tint-strong px-2 text-[12px] leading-[1.8] font-semibold text-ink-700">{soon}</span> : null}
        </span>
        <span className="mt-0.5 line-clamp-2 text-[14.5px] leading-[1.7] text-pretty text-ink-600">{summary}</span>
      </span>
    </Link>
  );
}
