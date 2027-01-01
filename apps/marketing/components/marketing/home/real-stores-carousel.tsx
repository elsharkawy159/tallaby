import type { CSSProperties } from "react";
import { MarqueeFrame } from "@/components/marketing/site/marquee-frame.client";
import { Container, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { STORE_INDUSTRY_NAMES } from "@/lib/marketing/recent-stores.lib";
import type { DirectoryStore } from "@/lib/marketing/store-directory.lib";
import type { TopStoresLabels } from "./top-stores-grid";

/** Stores needed before they split into two rows, so a row never repeats the same few cards. */
export const TWO_ROWS_FROM = 8;
/** Cards in one half of the loop: enough to fill a very wide screen while the other half slides in. */
const MIN_CARDS = 10;
/** Seconds each card takes to pass: slow enough to look at one. */
const SECONDS_PER_CARD = 7;

/**
 * "Real stores built on Tallaby" (owner, 2027-01-01): store cards gliding
 * across the whole screen, two rows in opposite directions. They stop under the
 * pointer, on keyboard focus, off screen and with the button; with reduced
 * motion they are still rows to swipe. Only the first copy of a row is read out.
 */
export function RealStoresCarousel({ stores, labels, locale }: { stores: readonly DirectoryStore[]; labels: TopStoresLabels & { visit: string; pause: string; play: string }; locale: string }) {
  if (stores.length === 0) return null;
  const rtl = locale === "ar";
  const rows = stores.length >= TWO_ROWS_FROM ? [stores.filter((_, i) => i % 2 === 0), stores.filter((_, i) => i % 2 === 1)] : [stores];

  return (
    <Section aria-labelledby="real-stores-title" className="overflow-hidden">
      <Container>
        <SectionHeading className="gap-2.5 max-[901px]:mb-6 [&_h2]:leading-[1.4] [&_h2_em]:text-ink-accent" id="real-stores-title" kicker={labels.kicker} title={labels.title} description={labels.body} />
      </Container>
      <MarqueeFrame pause={labels.pause} play={labels.play} className="mask-none! gap-4 md:gap-5">
        {rows.map((row, r) => {
          const copies = Math.ceil(MIN_CARDS / row.length) * 2;
          return (
            <div
              key={r}
              // The first row moves the way the page reads, the second the other way.
              data-reverse={(r % 2 === 0) === rtl ? "" : undefined}
              style={{ "--marquee-duration": `${(row.length * copies * SECONDS_PER_CARD) / 2}s` } as CSSProperties}
              className="store-marquee-track flex w-max"
            >
              {Array.from({ length: copies }, (_, copy) => (
                <ul key={copy} aria-hidden={copy > 0 || undefined} data-marquee-copy={copy > 0 ? "" : undefined} className="m-0 flex flex-none list-none gap-4 p-0 pe-4 md:gap-5 md:pe-5">
                  {row.map((store) => (
                    <li key={store.url} dir={rtl ? "rtl" : "ltr"} className="w-[280px] flex-none md:w-[340px]">
                      <StoreCard store={store} visit={labels.visit} locale={locale} tabIndex={copy > 0 ? -1 : undefined} />
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          );
        })}
      </MarqueeFrame>
    </Section>
  );
}

/** A store's hero photo with its logo, name and industry; opens the live store in a new tab. */
function StoreCard({ store, visit, locale, tabIndex }: { store: DirectoryStore; visit: string; locale: string; tabIndex?: number }) {
  const industry = store.industry ? STORE_INDUSTRY_NAMES[store.industry][locale === "ar" ? "ar" : "en"] : null;
  return (
    <a
      href={store.url}
      tabIndex={tabIndex}
      target="_blank"
      rel="noopener noreferrer"
      className="group block h-full overflow-hidden rounded-card border border-line bg-surface shadow-soft transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:no-underline hover:shadow-raise dark:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-tint">
        {/* eslint-disable-next-line @next/next/no-img-element -- store photos can live on any https host */}
        <img
          src={store.heroImageUrl ?? ""}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex items-center gap-3.5 px-[18px] py-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- seller logos can live on any https host */}
        <img
          src={store.logoUrl ?? ""}
          alt={store.name}
          width={52}
          height={52}
          loading="lazy"
          decoding="async"
          className="size-[52px] flex-none rounded-[14px] border border-line bg-white object-contain p-1"
        />
        <div className="min-w-0 leading-relaxed">
          <p className="m-0 truncate text-base font-bold text-ink-900">{store.name}</p>
          {industry ? <p className="m-0 truncate text-sm text-ink-500">{industry}</p> : null}
        </div>
        <span aria-hidden className="ms-auto hidden flex-none text-sm font-semibold text-ink-brand min-[901px]:block">
          {visit}
        </span>
      </div>
    </a>
  );
}
