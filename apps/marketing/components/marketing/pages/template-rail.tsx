import { TemplateFrame } from "@/components/marketing/templates/template-card";
import { themeDemoSrc } from "@workspace/lib/store-sites/theme-demo";
import type { GalleryEntry } from "@/lib/marketing/templates.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";
import { cn } from "@workspace/ui/lib/utils";

/** A template card from the real catalog: its home page (screenshot, else live) in a tall frame, its real name and blurb. Links to its page on themes.tallaby.com. */
export function TemplateRailCard({ entry, locale, previewLabel, className }: { entry: GalleryEntry; locale: string; previewLabel: string; className?: string }) {
  return (
    <a
      href={themesUrl(locale, `/themes/${entry.id}`)}
      className={cn(
        "group flex snap-center flex-col overflow-hidden rounded-card border border-line bg-surface p-2.5 text-inherit transition-shadow duration-200 hover:no-underline hover:shadow-[0_16px_36px_rgba(13,55,67,0.1)]",
        className,
      )}
    >
      <TemplateFrame shot={entry.shot} liveSrc={themeDemoSrc({ locale, key: entry.id, thumb: true })} className="shadow-none" />
      <div className="flex items-center justify-between gap-2.5 px-1.5 pt-3 pb-1.5">
        <div className="min-w-0">
          <b className="block truncate text-[15px] text-ink-900">{entry.name}</b>
          {entry.description ? <small className="line-clamp-1 text-[13px] text-ink-500">{entry.description}</small> : null}
        </div>
        <span className="text-[13px] font-bold whitespace-nowrap text-ink-brand">{previewLabel}</span>
      </div>
    </a>
  );
}
