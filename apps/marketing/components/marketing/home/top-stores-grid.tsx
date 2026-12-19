import { Link } from "@/i18n/navigation";
import { Container, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { STORE_INDUSTRY_NAMES } from "@/lib/marketing/recent-stores.lib";
import type { DirectoryStore } from "@/lib/marketing/store-directory.lib";

export type TopStoresLabels = { kicker: string; title: string; body: string; all: string };

/**
 * "Top stores" on the home page: a grid of cards, each showing the store's own hero photo with its
 * logo on top and its name and industry underneath, so visitors see real stores built on Tallaby.
 * `stores` comes from `selectTopStores` (empty below its threshold, then nothing renders). Each card
 * opens the live store in a new tab, like the logo strip.
 */
export function TopStoresGrid({ stores, labels, locale }: { stores: readonly DirectoryStore[]; labels: TopStoresLabels; locale: string }) {
  if (stores.length === 0) return null;
  const rtl = locale === "ar";

  return (
    <Section aria-labelledby="top-stores-title">
      <Container>
        <Reveal>
          <SectionHeading id="top-stores-title" kicker={labels.kicker} title={labels.title} description={labels.body} centered />
        </Reveal>
        <ul className="m-0 grid list-none grid-cols-1 gap-5 p-0 min-[641px]:grid-cols-2 min-[1081px]:grid-cols-3">
          {stores.map((store) => {
            const industry = store.industry ? STORE_INDUSTRY_NAMES[store.industry][rtl ? "ar" : "en"] : null;
            return (
              <li key={store.url}>
                <a
                  href={store.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block overflow-hidden rounded-2xl border border-line bg-surface transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand"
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
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                    {/* eslint-disable-next-line @next/next/no-img-element -- seller logos can live on any https host */}
                    <img
                      src={store.logoUrl ?? ""}
                      alt={store.name}
                      width={56}
                      height={56}
                      loading="lazy"
                      decoding="async"
                      className="absolute start-4 bottom-4 size-14 rounded-xl border border-line bg-surface object-contain p-1.5 shadow-soft"
                    />
                  </div>
                  <div className="px-4 py-3.5">
                    <p className="m-0 truncate text-base font-bold text-ink-900">{store.name}</p>
                    {industry ? <p className="m-0 mt-0.5 truncate text-sm text-ink-500">{industry}</p> : null}
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
        <div className="mt-10 flex justify-center">
          <Link
            href="/stores"
            className="rounded-sm text-sm font-bold text-ink-brand underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand"
          >
            {labels.all}
          </Link>
        </div>
      </Container>
    </Section>
  );
}
