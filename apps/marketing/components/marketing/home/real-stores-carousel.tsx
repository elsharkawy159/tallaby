import type { CSSProperties } from "react";
import { MarqueeFrame } from "@/components/marketing/site/marquee-frame.client";
import { Container, Section } from "@/components/marketing/site/layout-primitives";
import type { DirectoryStore } from "@/lib/marketing/store-directory.lib";
import { HomeHeading } from "./home-card";
import { StoreCard, type TopStoresLabels } from "./top-stores-grid";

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
export function RealStoresCarousel({ stores, labels, locale }: { stores: readonly DirectoryStore[]; labels: TopStoresLabels & { kicker: string; pause: string; play: string }; locale: string }) {
  if (stores.length === 0) return null;
  const rtl = locale === "ar";
  const rows = stores.length >= TWO_ROWS_FROM ? [stores.filter((_, i) => i % 2 === 0), stores.filter((_, i) => i % 2 === 1)] : [stores];

  return (
    <Section aria-labelledby="real-stores-title" className="overflow-hidden">
      <Container>
        <HomeHeading id="real-stores-title" kicker={labels.kicker} title={labels.title} description={labels.body} />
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
