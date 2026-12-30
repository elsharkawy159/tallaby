"use client";

import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Columns3, Copyright, ImageIcon, MousePointerClick, Palette, Share2 } from "lucide-react";
import type { SectionInstance, SiteLocale } from "@workspace/store-sections";
import { chromeOptionOn, footerColumnsOf, setChromeOption, type FooterDesign } from "@workspace/store-sections/render";
import { Field, NativeSelect, Segmented } from "@/components/seller-ui";
import { ColourField, SettingsGroup, TextsField, ToggleRow, useChromeData } from "./chrome-fields.client";
import { LogoFields, useOpenGroup, type Change } from "./header-settings.client";
import { ColumnsEditor } from "./link-lists.client";

const LINK = "font-semibold text-(--s-link)";

export function FooterSettings({
  footer,
  onFooter,
  design,
  onDesign,
  hasLogo,
  translated,
  defaultLocale,
  socialCount,
  logoUpload,
  code,
}: {
  footer: SectionInstance;
  onFooter: Change;
  design: FooterDesign;
  onDesign: (patch: Partial<FooterDesign>) => void;
  hasLogo: boolean;
  translated: boolean;
  defaultLocale: SiteLocale;
  /** Social links the store shows. */
  socialCount: number;
  logoUpload: ReactNode;
  /** The footer is the seller's own code: only the store's own buttons after it can be set. */
  code: boolean;
}) {
  const t = useTranslations("headerFooter");
  const { storeId, disabled } = useChromeData();
  const group = useOpenGroup(code ? "tools" : "columns");
  const { columns, about, colors } = design;
  const option = (name: "languageSwitcher" | "themeToggle" | "account") => ({
    checked: chromeOptionOn(footer, "footer", name),
    onChange: (on: boolean) => onFooter((now) => setChromeOption(now, "footer", name, on)),
  });

  return (
    <>
      {!code && (
        <>
          <SettingsGroup icon={Columns3} title={t("groups.columns")} summary={columns.mode === "custom" ? t("summaries.columns", { count: columns.items.length }) : t("columns.modes.theme")} {...group("columns")}>
            <Segmented
              label={t("groups.columns")}
              value={columns.mode}
              onChange={(mode) => onDesign({ columns: { mode, items: mode === "custom" && !columns.items.length ? footerColumnsOf(footer, defaultLocale) : columns.items } })}
              options={(["theme", "custom"] as const).map((mode) => ({ value: mode, label: t(`columns.modes.${mode}`) }))}
            />
            {columns.mode === "theme" ? (
              <p className="text-pretty text-[13px] text-(--s-subtle)">{t("columns.themeHint")}</p>
            ) : (
              <ColumnsEditor columns={columns.items} onChange={(items) => onDesign({ columns: { ...columns, items } })} />
            )}
            <ToggleRow label={t("columns.accordion")} hint={t("columns.accordionHint")} checked={design.accordion} onChange={(accordion) => onDesign({ accordion })} />
          </SettingsGroup>

          <SettingsGroup icon={ImageIcon} title={t("groups.about")} summary={t(hasLogo ? "summaries.logo" : "summaries.noLogo")} {...group("about")}>
            <LogoFields part="footer" instance={footer} onChange={onFooter} hasLogo={hasLogo} upload={logoUpload} />
            <ToggleRow label={t("about.show")} checked={about.show} onChange={(show) => onDesign({ about: { ...about, show } })} />
            {about.show && <TextsField long label={t("about.text")} hint={t("about.hint")} maxLength={600} value={about.text} onChange={(text) => onDesign({ about: { ...about, text } })} />}
          </SettingsGroup>

          <SettingsGroup icon={Share2} title={t("groups.social")} summary={t("summaries.social", { count: socialCount })} {...group("social")}>
            <ToggleRow
              label={t("social.show")}
              hint={
                <Link href={`/stores/${storeId}/settings#social`} className={LINK}>
                  {t("social.manage")}
                </Link>
              }
              checked={design.social}
              onChange={(social) => onDesign({ social })}
            />
            <ToggleRow
              label={t("social.payments")}
              hint={
                <Link href={`/stores/${storeId}/settings/payments`} className={LINK}>
                  {t("social.managePayments")}
                </Link>
              }
              checked={design.payments}
              onChange={(payments) => onDesign({ payments })}
            />
          </SettingsGroup>
        </>
      )}

      <SettingsGroup icon={MousePointerClick} title={t("groups.footerTools")} summary={t("summaries.footerTools")} {...group("tools")}>
        <ToggleRow label={t("tools.language")} hint={translated ? undefined : t("tools.oneLanguage")} disabled={!translated} {...option("languageSwitcher")} checked={translated && option("languageSwitcher").checked} />
        <ToggleRow label={t("tools.theme")} {...option("themeToggle")} />
        <ToggleRow label={t("tools.account")} {...option("account")} />
      </SettingsGroup>

      {!code && (
        <>
          <SettingsGroup icon={Palette} title={t("groups.look")} summary={t("summaries.look")} {...group("look")}>
            <div className="grid grid-cols-2 gap-2 max-[480px]:grid-cols-1">
              <ColourField label={t("colours.background")} value={colors.background} onChange={(background) => onDesign({ colors: { ...colors, background } })} />
              <ColourField label={t("colours.text")} value={colors.text} onChange={(text) => onDesign({ colors: { ...colors, text } })} />
            </div>
            <Field label={t("look.footerSpace")} htmlFor="footer-space">
              <NativeSelect id="footer-space" className="h-(--s-h-lg)" disabled={disabled} value={design.space ?? ""} onChange={(event) => onDesign({ space: (event.target.value || undefined) as FooterDesign["space"] })}>
                <option value="">{t("asTheme")}</option>
                {(["compact", "normal", "roomy"] as const).map((space) => (
                  <option key={space} value={space}>
                    {t(`look.spaces.${space}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </SettingsGroup>

          <SettingsGroup icon={Copyright} title={t("groups.copyright")} summary={t(design.copyright?.ar || design.copyright?.en ? "summaries.own" : "asTheme")} {...group("copyright")}>
            <TextsField
              label={t("copyright.text")}
              hint={t("copyright.hint")}
              maxLength={200}
              value={design.copyright}
              placeholder={{ ar: "© {year} اسم متجرك. كل الحقوق محفوظة.", en: "© {year} Your store. All rights reserved." }}
              onChange={(copyright) => onDesign({ copyright })}
            />
          </SettingsGroup>
        </>
      )}
    </>
  );
}
