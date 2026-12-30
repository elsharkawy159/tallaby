import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PRIVACY_VERSION } from "@workspace/lib/careers";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/i18n/format.lib";
import { CONTACT_EMAIL, mailTo, pageMetadata } from "@/lib/site/site.lib";

const SECTIONS = ["what", "why", "who", "where", "keep", "rights"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations("privacy"), getLocale()]);
  return pageMetadata({ path: "/privacy", locale: resolveLocale(locale), title: t("title"), description: t("description") });
}

/** What applicants agree to. Every line must be true of the code; a change needs a new `PRIVACY_VERSION`. */
export default async function PrivacyPage() {
  const [t, locale] = await Promise.all([getTranslations("privacy"), getLocale()]);
  return (
    <article className="mx-auto flex w-full max-w-[720px] flex-col gap-7">
      <header>
        <h1 className="text-[clamp(26px,3.4vw,36px)] leading-[1.4] font-bold text-(--s-ink)">{t("title")}</h1>
        <p className="mt-1 text-[13px] text-(--s-subtle)">{t("updated", { date: formatDate(`${PRIVACY_VERSION}T12:00:00Z`, locale) })}</p>
      </header>
      {SECTIONS.map((key) => (
        <section key={key} className="flex flex-col gap-1.5">
          <h2 className="text-[17px] font-bold text-(--s-ink)">{t(`${key}.title`)}</h2>
          <p className="text-[15px] leading-[1.9] text-pretty text-(--s-body)">
            {t.rich(`${key}.body`, {
              mine: (chunks) => (
                <Link href="/my-applications" className="font-semibold text-(--s-link) underline">
                  {chunks}
                </Link>
              ),
              mail: () => (
                <a href={mailTo("Careers privacy")} dir="ltr" className="font-semibold text-(--s-link) underline">
                  {CONTACT_EMAIL}
                </a>
              ),
            })}
          </p>
        </section>
      ))}
    </article>
  );
}
