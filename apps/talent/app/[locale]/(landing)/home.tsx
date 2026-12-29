import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryName, talentCategoryNames } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";
import { SearchForm, ServiceGrid } from "@/components/public/list-parts";
import { PersonGrid } from "@/components/public/person-card";
import { SiteFooter, SiteHeader, WRAP } from "@/components/shell/site-chrome";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { HomeData } from "./home.data";

const STEPS = ["pick", "contact", "agree"] as const;
const HEADING = "text-[clamp(22px,2.6vw,30px)] leading-[1.4] font-bold text-balance text-(--s-ink)";

/** The marketplace home: a question, and the services that answer it. Each line is true today: chat joins it when it ships. */
export async function Home({ categories, names, services, people }: HomeData) {
  const [t, tPublic, locale] = await Promise.all([getTranslations("home"), getTranslations("public"), getLocale()]);
  return (
    <div className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)]">
      <SiteHeader browse />

      <main className="flex-1">
        <section className={cn(WRAP, "pt-12 pb-16 max-[600px]:pt-7 max-[600px]:pb-11")}>
          <h1 className="text-[clamp(34px,5.4vw,60px)] leading-[1.25] font-bold text-balance text-(--s-ink)">{t("title")}</h1>
          {/* The answers to the question, large enough to be read as part of it. */}
          <ul aria-label={tPublic("list.categories")} className="mt-5 flex flex-wrap gap-x-7 gap-y-1 max-[600px]:gap-x-5">
            {categories.map((category) => (
              <li key={category.key}>
                <Link
                  href={`/categories/${category.slug}`}
                  className="inline-flex min-h-11 items-center text-[clamp(18px,2.2vw,25px)] font-semibold text-(--s-link) underline decoration-(--s-field-strong) decoration-2 underline-offset-8 transition-colors duration-150 hover:decoration-accent"
                >
                  {talentCategoryName(category, locale)}
                </Link>
              </li>
            ))}
          </ul>
          <SearchForm path="/services" placeholder={tPublic("services.search")} large className="mt-8 max-w-[640px]" />
          <Link href="/dashboard/jobs/new" rel="nofollow" prefetch={false} className="mt-2 inline-flex min-h-11 items-center text-[15px] font-semibold text-(--s-link) underline-offset-4 hover:underline">
            {t("post")}
          </Link>
          <p className="mt-2 max-w-[560px] text-[15px] leading-[1.8] text-pretty text-(--s-muted)">{t("body")}</p>
        </section>

        <Shelf title={t("services")} all={{ href: "/services", label: t("allServices") }}>
          <ServiceGrid cards={services} names={talentCategoryNames(names, locale)} />
        </Shelf>

        <section className="mt-16 border-y border-(--s-line) bg-(--s-surface) py-14 max-[600px]:mt-12 max-[600px]:py-11">
          <div className={WRAP}>
            <h2 className={HEADING}>{t("steps.title")}</h2>
            <ol className="mt-7 grid grid-cols-3 gap-x-10 gap-y-7 max-[800px]:grid-cols-1">
              {STEPS.map((key, index) => (
                <li key={key} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 gap-y-1">
                  <span aria-hidden className="row-span-2 grid size-10 place-items-center rounded-full bg-primary-soft text-[15px] font-bold text-primary-ink">
                    {index + 1}
                  </span>
                  <h3 className="self-center text-base font-bold text-(--s-ink)">{t(`steps.${key}.title`)}</h3>
                  <p className="text-sm leading-[1.8] text-pretty text-(--s-muted)">{t(`steps.${key}.body`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Shelf title={t("people")} all={{ href: "/freelancers", label: t("allPeople") }} className="pt-16 max-[600px]:pt-12">
          <PersonGrid cards={people} />
        </Shelf>

        <section className={cn(WRAP, "py-16 max-[600px]:py-12")}>
          <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-[32px] bg-(--tallaby-teal-900) px-[clamp(22px,5vw,56px)] py-[clamp(30px,4vw,48px)] text-white dark:border dark:border-(--s-line)">
            <div>
              <h2 className="text-[clamp(22px,2.8vw,32px)] leading-[1.4] font-bold text-balance">{t("join.title")}</h2>
              <p className="mt-1.5 max-w-[520px] text-[15px] leading-[1.8] text-pretty text-white/85">{t("join.body")}</p>
            </div>
            <Button asChild className="h-[52px] px-7 text-[15px]">
              <Link href="/join">{tPublic("nav.join")}</Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function Shelf({ title, all, className, children }: { title: string; all: { href: string; label: string }; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn(WRAP, className)}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4">
        <h2 className={HEADING}>{title}</h2>
        <Link href={all.href} className="inline-flex min-h-10 items-center text-sm font-semibold text-(--s-link) hover:underline">
          {all.label}
        </Link>
      </div>
      {children}
    </section>
  );
}
