import { Suspense } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { FREELANCER_MAX_SERVICES, FREELANCER_MAX_WORKS, talentCategoryName } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";
import { ServiceCard } from "@/components/service-card";
import { SiteFooter, SiteHeader, WRAP } from "@/components/shell/site-chrome";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getCategories, getSettings } from "@/lib/talent.server";

const STEPS = ["signUp", "service", "review", "contact"] as const;
const GET = ["profile", "services", "works", "numbers"] as const;
const MONEY = ["commission", "direct", "notPart"] as const;
const YES = ["clear", "real", "details"] as const;
const NO = ["contact", "others", "promises"] as const;
const FAQ = ["cost", "who", "see", "contact", "price", "store", "delete"] as const;

const HEADING = "text-[clamp(24px,3vw,34px)] leading-[1.4] font-bold text-balance text-(--s-ink)";
const BIG_BUTTON = "h-[52px] px-7 text-[15px]";

/** Everything a freelancer asks before joining. Each line is true today: jobs, proposals and chat join it when they ship. */
export async function Landing() {
  const t = await getTranslations("join");

  return (
    <div className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)]">
      <SiteHeader />

      <main className="flex-1">
        <section className={cn(WRAP, "grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center gap-x-14 gap-y-12 pt-10 pb-20 max-[900px]:grid-cols-1 max-[900px]:pt-6 max-[900px]:pb-14")}>
          <div className="flex flex-col items-start gap-5">
            <h1 className="max-w-[560px] text-[clamp(34px,5.2vw,58px)] leading-[1.25] font-bold text-balance text-(--s-ink)">{t("hero.title")}</h1>
            <p className="max-w-[480px] text-[17px] leading-[1.8] text-pretty text-(--s-body)">{t("hero.body")}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button asChild className={BIG_BUTTON}>
                <Link href="/signup">{t("cta")}</Link>
              </Button>
              <span className="text-sm text-(--s-muted)">{t("hero.note")}</span>
            </div>
          </div>
          <Example />
        </section>

        <section className="border-y border-(--s-line) bg-(--s-surface) py-16 max-[600px]:py-12">
          <div className={WRAP}>
            <h2 className={HEADING}>{t("steps.title")}</h2>
            <ol className="mt-9 grid grid-cols-4 gap-x-8 gap-y-7 max-[900px]:grid-cols-2 max-[600px]:grid-cols-1">
              {STEPS.map((key, index) => (
                <li key={key} className="flex flex-col gap-2 max-[600px]:grid max-[600px]:grid-cols-[40px_minmax(0,1fr)] max-[600px]:gap-x-4 max-[600px]:gap-y-1">
                  <span aria-hidden className="mb-2 grid size-10 place-items-center rounded-full bg-primary-soft text-[15px] font-bold text-primary-ink max-[600px]:row-span-2 max-[600px]:mb-0">
                    {index + 1}
                  </span>
                  <h3 className="text-base font-bold text-(--s-ink)">{t(`steps.${key}.title`)}</h3>
                  <p className="text-sm leading-[1.8] text-pretty text-(--s-muted)">{t(`steps.${key}.body`)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={cn(WRAP, "grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-x-14 gap-y-7 py-20 max-[900px]:grid-cols-1 max-[600px]:py-14")}>
          <h2 className={HEADING}>{t("get.title")}</h2>
          <dl className="divide-y divide-(--s-line)">
            {GET.map((key) => (
              <div key={key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-x-6 gap-y-1 py-5 first:pt-1 last:pb-0 max-[600px]:grid-cols-1">
                <dt className="text-base font-bold text-(--s-ink)">
                  {key === "services" ? (
                    <Suspense fallback={t("get.services.title", { services: FREELANCER_MAX_SERVICES })}>
                      <ServicesTitle />
                    </Suspense>
                  ) : (
                    t(`get.${key}.title`, { works: FREELANCER_MAX_WORKS })
                  )}
                </dt>
                <dd className="text-[15px] leading-[1.8] text-pretty text-(--s-muted)">{t(`get.${key}.body`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* The one dark band: money is the first thing freelancers ask about. */}
        <section className={WRAP}>
          <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center gap-x-14 gap-y-7 rounded-[32px] bg-(--tallaby-teal-900) px-[clamp(22px,5vw,64px)] py-[clamp(36px,5vw,64px)] text-white max-[900px]:grid-cols-1 dark:border dark:border-(--s-line)">
            <h2 className="text-[clamp(28px,4vw,44px)] leading-[1.35] font-bold text-balance">{t("money.title")}</h2>
            <ul className="flex flex-col gap-4 text-[15px] leading-[1.8] text-white/85">
              {MONEY.map((key) => (
                <li key={key} className="border-s-2 border-accent ps-4 text-pretty">
                  {t(`money.${key}`)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <Suspense fallback={<div className="h-[260px]" />}>
          <Categories />
        </Suspense>

        <section className={cn(WRAP, "py-20 max-[600px]:py-14")}>
          <h2 className={HEADING}>{t("review.title")}</h2>
          <div className="mt-7 grid grid-cols-2 gap-x-14 gap-y-8 max-[600px]:grid-cols-1">
            <Rules title={t("review.yesTitle")} items={YES.map((key) => t(`review.yes.${key}`))} icon={<Check aria-hidden className="mt-1 size-[18px] shrink-0 text-success" />} />
            <Rules title={t("review.noTitle")} items={NO.map((key) => t(`review.no.${key}`))} icon={<X aria-hidden className="mt-1 size-[18px] shrink-0 text-destructive" />} />
          </div>
          <p className="mt-8 max-w-[640px] text-[15px] leading-[1.8] text-pretty text-(--s-muted)">{t("review.after")}</p>
        </section>

        <section className="border-t border-(--s-line) bg-(--s-surface) py-20 max-[600px]:py-14">
          <div className={cn(WRAP, "grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-x-14 gap-y-6 max-[900px]:grid-cols-1")}>
            <h2 className={HEADING}>{t("faq.title")}</h2>
            <div className="divide-y divide-(--s-line)">
              {FAQ.map((key) => (
                <details key={key} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-bold text-(--s-ink) [&::-webkit-details-marker]:hidden">
                    {t(`faq.${key}.q`)}
                    <ChevronDown aria-hidden className="size-5 shrink-0 text-(--s-subtle) transition-transform duration-150 group-open:rotate-180" />
                  </summary>
                  <p className="max-w-[600px] pb-5 text-[15px] leading-[1.8] text-pretty text-(--s-muted)">{t(`faq.${key}.a`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-(--s-line)">
          <div className={cn(WRAP, "flex flex-wrap items-center justify-between gap-x-10 gap-y-6 py-16 max-[600px]:py-12")}>
            <div>
              <h2 className={HEADING}>{t("end.title")}</h2>
              <p className="mt-2 text-[15px] leading-[1.8] text-(--s-muted)">{t("end.body")}</p>
            </div>
            <Button asChild className={BIG_BUTTON}>
              <Link href="/signup">{t("cta")}</Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

/** Admin sets both, so they are read when the page is opened: the site is built without a database. The page to share must open even when the read fails. */
async function readSettings<T>(what: string, read: () => Promise<T>): Promise<T | null> {
  await connection();
  return read().catch((error) => {
    logServerError("freelancers", `landing ${what} failed`, {}, error);
    return null;
  });
}

async function ServicesTitle() {
  const [t, settings] = await Promise.all([getTranslations("join"), readSettings("settings", getSettings)]);
  return t("get.services.title", { services: settings?.maxServices ?? FREELANCER_MAX_SERVICES });
}

async function Categories() {
  const [t, locale, categories] = await Promise.all([getTranslations("join.categories"), getLocale(), readSettings("categories", getCategories)]);
  const main = categories?.filter((category) => category.isActive && category.parentKey === null) ?? [];
  if (main.length === 0) return null;
  return (
    <section className={cn(WRAP, "pt-20 max-[600px]:pt-14")}>
      <h2 className={HEADING}>{t("title")}</h2>
      <p className="mt-2 text-[15px] text-(--s-muted)">{t("body")}</p>
      <ul className="mt-6 flex flex-wrap gap-2.5">
        {main.map((category) => (
          <li key={category.key} className="rounded-full border border-(--s-field-strong) bg-(--s-surface) px-4 py-2 text-sm font-semibold text-(--s-text)">
            {talentCategoryName(category, locale)}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The card people really see, and the message WhatsApp opens with when they tap it. */
async function Example() {
  const t = await getTranslations("join.example");
  const name = t("name");
  const service = t("service");
  return (
    <figure aria-label={t("label")} className="mx-auto w-full max-w-[400px]">
      <div className="w-[86%]">
        <ServiceCard title={service} category={t("category")} cover="/join/example-cover.svg" person={{ name, photo: null }} price={t("price")} rating={{ count: 0, sum: 0 }} />
      </div>
      <div className="relative -mt-3 ms-auto w-[84%] rounded-[20px] rounded-se-[6px] border border-(--s-whatsapp-line) bg-(--s-whatsapp-soft) px-4 py-3.5 shadow-(--s-shadow-hover)">
        <b className="block text-xs font-bold text-(--s-whatsapp-sub)">{t("from")}</b>
        <p className="mt-1 text-sm leading-[1.8] text-pretty text-(--s-whatsapp-ink)">{t("message", { name, service })}</p>
      </div>
      <figcaption className="mt-4 text-center text-[13px] text-(--s-muted)">{t("caption")}</figcaption>
    </figure>
  );
}

function Rules({ title, items, icon }: { title: string; items: string[]; icon: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-base font-bold text-(--s-ink)">{title}</h3>
      <ul className="mt-4 flex flex-col gap-3.5">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-3 text-[15px] leading-[1.75] text-(--s-body)">
            {icon}
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
