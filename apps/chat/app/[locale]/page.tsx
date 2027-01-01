import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { CHAT_PLAN_IDS, CHAT_TRIAL } from "@workspace/chat-agent";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";
import { AuthLegal } from "@/components/auth/auth-legal";
import { PlanCard } from "@/components/plan-card";
import { Logo } from "@/components/shell/logo";
import { LanguageSwitch } from "@/components/shell/switches.client";
import { Button, Field, TextInput } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { localePath, resolveLocale } from "@/i18n/routing";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations("meta"), getLocale().then(resolveLocale)]);
  const at = (language: "ar" | "en") => `${chatOrigin()}${localePath("/", language)}`;
  return { title: { absolute: t("title") }, description: t("description"), robots: { index: true, follow: true }, alternates: { canonical: at(locale), languages: { ar: at("ar"), en: at("en"), "x-default": at("ar") } } };
}

/** The link first: the form is a plain address, so it works before the page's code loads and survives signing up. */
export default async function HomePage() {
  const [t, tCommon, locale] = await Promise.all([getTranslations("landing"), getTranslations("common"), getLocale().then(resolveLocale)]);
  return (
    <div className="flex min-h-dvh flex-col [background:var(--s-wash),var(--background)]">
      <header className="mx-auto flex h-[72px] w-full max-w-[1080px] items-center gap-2 px-[clamp(18px,4vw,40px)]">
        <Logo alt={tCommon("brand")} />
        <div className="ms-auto flex items-center gap-1">
          <LanguageSwitch />
          <Button asChild variant="mini" size="sm">
            <Link href="/login">{t("signIn")}</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-16 px-[clamp(18px,4vw,40px)] py-[clamp(36px,8vw,88px)]">
        <section className="mx-auto flex w-full max-w-[640px] flex-col items-center text-center">
          <h1 className="text-[clamp(30px,4.6vw,46px)] leading-[1.35] font-bold text-balance text-(--s-ink)">{t("title")}</h1>
          <p className="mt-4 text-[16px] leading-[1.9] text-pretty text-(--s-muted)">{t("lead")}</p>
          <form action={localePath("/start", locale)} className="mt-8 flex w-full flex-col gap-4">
            <Field label={t("link")} htmlFor="site" className="text-start">
              <TextInput id="site" name="site" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} dir="ltr" required maxLength={300} placeholder={t("placeholder")} className="h-[52px] text-base" />
            </Field>
            <Button type="submit" size="wide">
              {t("submit")}
            </Button>
          </form>
          <p className="mt-3 text-[13.5px] text-(--s-muted)">{t("note", { days: CHAT_TRIAL.days, replies: CHAT_TRIAL.replies })}</p>
        </section>

        <section aria-labelledby="plans" className="flex flex-col gap-5">
          <h2 id="plans" className="text-center text-xl font-bold text-(--s-ink)">
            {t("plansTitle")}
          </h2>
          <ul className="grid gap-4 min-[760px]:grid-cols-3">
            {CHAT_PLAN_IDS.map((id) => (
              <li key={id}>
                <PlanCard id={id} />
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="px-4 pb-6">
        <AuthLegal />
      </footer>
    </div>
  );
}
