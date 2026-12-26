import { cn } from "@workspace/ui/lib/utils";
import { Container, Section } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { STORE_INDUSTRY_NAMES } from "@/lib/marketing/recent-stores.lib";
import type { DirectoryStore } from "@/lib/marketing/store-directory.lib";
import { HOME_SLIDE, HomeHeading } from "./home-card";

export type TopStoresLabels = { kicker: string; title: string; body: string; visit: string };

/**
 * "Top stores" on the home page: a grid of cards, each showing the store's own hero photo, then its
 * logo, name and industry, so visitors see real stores built on Tallaby.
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
          <HomeHeading id="top-stores-title" kicker={labels.kicker} title={labels.title} description={labels.body} centered />
        </Reveal>
        <ul className={cn(HOME_SLIDE, "m-0 list-none gap-5 min-[901px]:grid-cols-2 min-[901px]:p-0 min-[1081px]:grid-cols-3")}>
          {stores.map((store) => {
            const industry = store.industry ? STORE_INDUSTRY_NAMES[store.industry][rtl ? "ar" : "en"] : null;
            return (
              <li key={store.url} className="min-w-0">
                <a
                  href={store.url}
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
                      {labels.visit}
                    </span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
