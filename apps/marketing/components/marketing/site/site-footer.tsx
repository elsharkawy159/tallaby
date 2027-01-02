import Image from "next/image";
import { Mail, MapPin, Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { type PaymentMethod, PaymentMethodIcons } from "@/components/layout/payment-method-icons";
import { CookieSettingsButton } from "@/components/layout/tracking-consent-banner.client";
import { getPageNow } from "@/lib/marketing/clock.server";
import { footerColumns, type FooterLink } from "@/lib/marketing/footer-links.lib";
import { CONTACT, SOCIAL_LINKS } from "@/lib/marketing/site.lib";
import { BrandIcon, type BrandIconName } from "./brand-icon";
import { Container } from "./layout-primitives";
import { PageLink } from "./page-link";
import { ThemeSwitch } from "./theme-switch.client";

const PAYMENT_METHODS: PaymentMethod[] = ["visa", "mastercard", "meeza", "apple-pay", "google-pay"];

/**
 * Who we are, then every link column (`footer-links.lib.ts`; owner, 2027-01-01,
 * which replaced the short footer of 2026-12-03), then a darker bar with the
 * theme, the social buttons and the payment marks.
 */
export async function SiteFooter() {
  const [locale, t, nav, names, now] = await Promise.all([getLocale(), getTranslations("siteFooter"), getTranslations("footerNav"), getTranslations("competitors"), getPageNow()]);
  const columns = footerColumns(locale, now);
  const labelOf = (item: FooterLink) => ("competitorId" in item ? names(`${item.competitorId}.name`) : nav(`links.${item.key}`));

  const socials: { id: BrandIconName; href: string; label: string }[] = [
    ...(["facebook", "instagram", "tiktok", "youtube", "x", "linkedin"] as const).map((id) => ({ id, href: SOCIAL_LINKS[id].href, label: SOCIAL_LINKS[id].label })),
    ...(CONTACT.whatsapp ? [{ id: "whatsapp" as const, href: CONTACT.whatsapp, label: "WhatsApp" }] : []),
  ];

  const link = "text-ink-on-dark transition-colors duration-150 hover:text-amber-600 hover:no-underline";
  // Phones: each link gets a 40px-tall row so it is easy to tap.
  const tap = "max-[860px]:inline-flex max-[860px]:min-h-10 max-[860px]:items-center";

  return (
    <footer data-print="hide" className="text-sm text-ink-on-dark">
      <div className="bg-footer-top pt-14 pb-12">
        <Container className="grid gap-10 min-[1081px]:grid-cols-[minmax(0,1fr)_minmax(0,3.2fr)] min-[1081px]:gap-14">
          <div>
            <PageLink href="/" className="mb-[18px] inline-block">
              <Image src="/logo-white.png" alt="طلبي" width={118} height={30} className="block h-[30px] w-auto" />
            </PageLink>
            <p className="max-w-[330px] leading-[1.85] text-[#d5e2e5]">{t("about")}</p>
            <ul className="mt-5 grid gap-3 max-[860px]:gap-0 [&_svg]:size-[17px] [&_svg]:flex-none [&_svg]:text-amber-600">
              <li className="flex items-center gap-2.5">
                <MapPin aria-hidden />
                <span>{t("location")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail aria-hidden />
                <a href={`mailto:${CONTACT.email}`} dir="ltr" className={`font-latin ${link} ${tap}`}>
                  {CONTACT.email}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone aria-hidden />
                <a href={`tel:${CONTACT.phoneTel}`} dir="ltr" className={`font-latin tabular-nums ${link} ${tap}`}>
                  {CONTACT.phone}
                </a>
              </li>
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-9 min-[641px]:grid-cols-4 min-[641px]:gap-x-8 min-[641px]:gap-y-11">
            {columns.map((col) => {
              const title = nav(`titles.${col.id}`);
              return (
                <nav key={col.id} aria-label={title}>
                  <h2 className="mb-4 text-base font-bold text-white">{title}</h2>
                  <ul className="grid gap-2.5 max-[860px]:gap-0">
                    {col.links.map((item) => (
                      <li key={item.href}>
                        <PageLink href={item.href} className={`${link} ${tap}`}>
                          {labelOf(item)}
                        </PageLink>
                      </li>
                    ))}
                    {col.id === "legal" ? (
                      <li>
                        <CookieSettingsButton className={`${link} ${tap}`} />
                      </li>
                    ) : null}
                  </ul>
                </nav>
              );
            })}
          </div>
        </Container>
      </div>

      <div className="bg-footer-bar py-[22px]">
        <Container className="flex flex-col items-start justify-between gap-6 min-[861px]:flex-row min-[861px]:items-center">
          <div className="flex flex-col items-start gap-3 text-[13px]">
            <span className="font-latin">{t("rights", { year: new Date(now).getFullYear() })}</span>
            <ThemeSwitch labels={{ group: t("theme"), system: t("themeSystem"), light: t("themeLight"), dark: t("themeDark") }} />
          </div>
          <div className="flex flex-col items-start gap-3.5 min-[861px]:items-end">
            <div className="flex flex-wrap gap-2" aria-label={t("social")} role="list">
              {socials.map((s) => (
                <a
                  key={s.id}
                  role="listitem"
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="grid size-[38px] place-items-center max-[860px]:size-10 rounded-full border border-white/15 text-white transition-colors duration-150 hover:border-amber-600 hover:bg-amber-600 hover:text-teal-900"
                >
                  <BrandIcon name={s.id} className="size-[17px]" />
                </a>
              ))}
            </div>
            <div dir="ltr" aria-label={t("paymentMethods")} role="group">
              <PaymentMethodIcons methods={PAYMENT_METHODS} className="gap-1.5" iconClassName="h-[30px]" />
            </div>
          </div>
        </Container>
      </div>
    </footer>
  );
}
