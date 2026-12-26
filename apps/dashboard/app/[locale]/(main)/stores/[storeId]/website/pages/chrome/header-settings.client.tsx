"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpDown, Heart, ImageIcon, Megaphone, Menu, Monitor, MousePointerClick, Palette, PanelBottom, Plus, Search, Smartphone, UserRound, X } from "lucide-react";
import type { SectionInstance } from "@workspace/store-sections";
import {
  HEADER_SPACE,
  HEADER_TOOLS,
  LOGO_HEIGHT_RANGE,
  MAX_BAR_MESSAGES,
  MOBILE_MENU_PROP,
  chromeOptionOn,
  drawChrome,
  drawnOn,
  isAccountTool,
  isSearchIcon,
  isWideSearch,
  isWishlistTool,
  logoHeightOf,
  readLogoHeights,
  setChromeOption,
  setHeaderDesign,
  setLogoHeight,
  type ChromeDevice,
  type ChromePart,
  type HeaderDesign,
  type HeaderTool,
} from "@workspace/store-sections/render";
import { BottomNavEditor, MobileMenuEditor } from "@workspace/store-editor/inspector/phone-chrome.client";
import { Field, IconButton, NativeSelect, OptionCard, Segmented, SellerButton } from "@/components/seller-ui";
import type { WebsitePageRow } from "../../website.types";
import { ColourField, DeviceRow, LinkField, SettingsGroup, SizeField, TextsField, ToggleRow, useChromeData } from "./chrome-fields.client";
import { MenuEditor } from "./link-lists.client";
import { menuFromTheme } from "./chrome.lib";

export type Change = (update: (instance: SectionInstance) => SectionInstance) => void;

const TOOL_ICONS = { search: Search, wishlist: Heart, account: UserRound } as const;
const TOOL_MATCH: Record<HeaderTool, Parameters<typeof drawnOn>[1]> = { search: (node) => isWideSearch(node) || isSearchIcon(node), wishlist: isWishlistTool, account: isAccountTool };

/** Which group is open: one at a time, so the page stays short. */
export function useOpenGroup(first: string | null) {
  const [open, setOpen] = useState<string | null>(first);
  return (key: string) => ({ open: open === key, onToggle: () => setOpen((now) => (now === key ? null : key)) });
}

/** The logo's size on computers and phones, and the store's name beside it: the same for the header and the footer. */
export function LogoFields({ part, instance, onChange, hasLogo, upload }: { part: ChromePart; instance: SectionInstance; onChange: Change; hasLogo: boolean; upload: ReactNode }) {
  const t = useTranslations("headerFooter.logo");
  const own = readLogoHeights(instance);
  const on = chromeOptionOn(instance, part, "logo");
  return (
    <>
      {upload}
      <ToggleRow label={t("show")} hint={hasLogo ? undefined : t("noLogo")} checked={on} onChange={(checked) => onChange((now) => setChromeOption(now, part, "logo", checked))} />
      {hasLogo && on && (
        <>
          <ToggleRow label={t("name")} checked={chromeOptionOn(instance, part, "storeName")} onChange={(checked) => onChange((now) => setChromeOption(now, part, "storeName", checked))} />
          {(["desktop", "mobile"] as const).map((device) => (
            <SizeField
              key={device}
              icon={device === "desktop" ? Monitor : Smartphone}
              label={t(`size.${device}`)}
              value={logoHeightOf(instance, part, device)}
              min={LOGO_HEIGHT_RANGE[device].min}
              max={LOGO_HEIGHT_RANGE[device].max}
              step={2}
              onChange={(value) => onChange((now) => setLogoHeight(now, part, device, value))}
              onReset={own[device] === undefined ? undefined : () => onChange((now) => setLogoHeight(now, part, device, null))}
            />
          ))}
        </>
      )}
    </>
  );
}

export function HeaderSettings({
  header,
  onHeader,
  design,
  onDesign,
  pages,
  hasLogo,
  translated,
  logoUpload,
  code,
}: {
  header: SectionInstance;
  onHeader: Change;
  design: HeaderDesign;
  onDesign: (patch: Partial<HeaderDesign>) => void;
  pages: WebsitePageRow[];
  hasLogo: boolean;
  translated: boolean;
  logoUpload: ReactNode;
  /** The header is the seller's own code: only what is drawn around it can be set. */
  code: boolean;
}) {
  const t = useTranslations("headerFooter");
  const { locales, disabled } = useChromeData();
  const group = useOpenGroup(code ? "bar" : "logo");
  const { bar, menu, tools, colors, phone } = design;
  const setBar = (patch: Partial<HeaderDesign["bar"]>) => onDesign({ bar: { ...bar, ...patch } });
  const setMenu = (patch: Partial<HeaderDesign["menu"]>) => onDesign({ menu: { ...menu, ...patch } });

  // What the header shows now on each device: the theme's icons with the seller's changes.
  const drawn = code ? [] : (drawChrome(setHeaderDesign(header, design), "header", { translated, hasLogo })?.componentTree ?? []);
  const shown = (tool: HeaderTool): Record<ChromeDevice, boolean> => ({ desktop: drawnOn(drawn, TOOL_MATCH[tool], "desktop"), mobile: drawnOn(drawn, TOOL_MATCH[tool], "mobile") });
  const editorPages = pages.map((page) => ({ ...page, content: { sections: [] }, version: 0 }));
  const option = (name: "languageSwitcher" | "themeToggle" | "bottomNav") => ({
    checked: chromeOptionOn(header, "header", name),
    onChange: (on: boolean) => onHeader((now) => setChromeOption(now, "header", name, on)),
  });
  const bottomNav = option("bottomNav");

  return (
    <>
      {!code && (
        <SettingsGroup icon={ImageIcon} title={t("groups.logo")} summary={t(hasLogo ? "summaries.logo" : "summaries.noLogo")} {...group("logo")}>
          <LogoFields part="header" instance={header} onChange={onHeader} hasLogo={hasLogo} upload={logoUpload} />
        </SettingsGroup>
      )}

      <SettingsGroup icon={Megaphone} title={t("groups.bar")} summary={t(`bar.modes.${bar.mode}`)} {...group("bar")}>
        <Segmented
          label={t("groups.bar")}
          value={bar.mode}
          onChange={(mode) => setBar({ mode, ...(mode === "on" && !bar.messages.length && { messages: [{}] }) })}
          options={(code ? (["theme", "on"] as const) : (["theme", "on", "off"] as const)).map((mode) => ({ value: mode, label: t(code && mode === "theme" ? "bar.modes.off" : `bar.modes.${mode}`) }))}
        />
        {bar.mode === "on" && (
          <>
            {bar.messages.map((message, i) => (
              <div key={i} className="flex items-start gap-1.5">
                <div className="min-w-0 flex-1">
                  <TextsField label={t("bar.message", { number: i + 1 })} maxLength={160} value={message} placeholder={{ ar: "شحن مجاني للطلبات فوق ٥٠٠ جنيه", en: "Free delivery on orders over 500" }} onChange={(next) => setBar({ messages: bar.messages.map((m, at) => (at === i ? next : m)) })} />
                </div>
                {bar.messages.length > 1 && (
                  <IconButton className="mt-7" disabled={disabled} aria-label={t("bar.remove", { number: i + 1 })} onClick={() => setBar({ messages: bar.messages.filter((_, at) => at !== i) })}>
                    <X aria-hidden />
                  </IconButton>
                )}
              </div>
            ))}
            {bar.messages.length < MAX_BAR_MESSAGES && (
              <SellerButton variant="mini" size="xs" className="self-start" disabled={disabled} onClick={() => setBar({ messages: [...bar.messages, {}] })}>
                <Plus aria-hidden />
                {t("bar.add")}
              </SellerButton>
            )}
            <LinkField optional label={t("bar.link")} href={bar.href ?? ""} onChange={(href) => setBar({ href: href || undefined })} />
            <ToggleRow label={t("bar.moving")} hint={t("bar.movingHint")} checked={bar.moving} onChange={(moving) => setBar({ moving })} />
            <div className="grid grid-cols-2 gap-2 max-[480px]:grid-cols-1">
              <ColourField label={t("colours.background")} value={bar.background} onChange={(background) => setBar({ background })} />
              <ColourField label={t("colours.text")} value={bar.color} onChange={(color) => setBar({ color })} />
            </div>
            <Field label={t("bar.where")} htmlFor="bar-device">
              <NativeSelect id="bar-device" className="h-(--s-h-lg)" disabled={disabled} value={bar.device ?? "all"} onChange={(event) => setBar({ device: event.target.value === "all" ? undefined : (event.target.value as ChromeDevice) })}>
                <option value="all">{t("devices.all")}</option>
                <option value="desktop">{t("devices.desktop")}</option>
                <option value="mobile">{t("devices.mobile")}</option>
              </NativeSelect>
            </Field>
          </>
        )}
      </SettingsGroup>

      {!code && (
        <>
          <SettingsGroup icon={Menu} title={t("groups.menu")} summary={menu.mode === "custom" ? t("summaries.menu", { count: menu.items.length }) : t("menu.modes.theme")} {...group("menu")}>
            <Segmented
              label={t("groups.menu")}
              value={menu.mode}
              onChange={(mode) => setMenu({ mode, ...(mode === "custom" && !menu.items.length && { items: menuFromTheme(header) }) })}
              options={(["theme", "custom"] as const).map((mode) => ({ value: mode, label: t(`menu.modes.${mode}`) }))}
            />
            {menu.mode === "theme" ? (
              <p className="text-pretty text-[13px] text-(--s-subtle)">{t("menu.themeHint")}</p>
            ) : (
              <>
                <MenuEditor items={menu.items} onChange={(items) => setMenu({ items })} />
                <fieldset disabled={disabled} className="flex flex-col gap-2">
                  <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("menu.panel")}</legend>
                  <div className="grid grid-cols-2 gap-2 max-[480px]:grid-cols-1">
                    {(["list", "columns"] as const).map((panel) => (
                      <OptionCard key={panel} name="menu-panel" title={t(`menu.panels.${panel}.title`)} description={t(`menu.panels.${panel}.hint`)} checked={menu.panel === panel} onChange={() => setMenu({ panel })} />
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("menu.size")} htmlFor="menu-size">
                <NativeSelect id="menu-size" className="h-(--s-h-lg)" disabled={disabled} value={menu.size ?? ""} onChange={(event) => setMenu({ size: (event.target.value || undefined) as HeaderDesign["menu"]["size"] })}>
                  <option value="">{t("asTheme")}</option>
                  {(["sm", "md", "lg"] as const).map((size) => (
                    <option key={size} value={size}>
                      {t(`menu.sizes.${size}`)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t("menu.weight")} htmlFor="menu-weight">
                <NativeSelect id="menu-weight" className="h-(--s-h-lg)" disabled={disabled} value={menu.weight ?? ""} onChange={(event) => setMenu({ weight: (event.target.value || undefined) as HeaderDesign["menu"]["weight"] })}>
                  <option value="">{t("asTheme")}</option>
                  {(["normal", "semibold", "bold"] as const).map((weight) => (
                    <option key={weight} value={weight}>
                      {t(`menu.weights.${weight}`)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
          </SettingsGroup>

          <SettingsGroup icon={MousePointerClick} title={t("groups.tools")} summary={t("summaries.tools")} {...group("tools")}>
            {HEADER_TOOLS.map((tool) => (
              <DeviceRow key={tool} icon={TOOL_ICONS[tool]} label={t(`tools.${tool}`)} shown={shown(tool)} onChange={(device, on) => onDesign({ tools: { ...tools, [tool]: { ...tools[tool], [device]: on } } })} />
            ))}
            <div className="flex flex-col gap-4 border-t border-(--s-line-soft) pt-4">
              <ToggleRow label={t("tools.language")} hint={translated ? undefined : t("tools.oneLanguage")} disabled={!translated} {...option("languageSwitcher")} checked={translated && option("languageSwitcher").checked} />
              <ToggleRow label={t("tools.theme")} {...option("themeToggle")} />
            </div>
          </SettingsGroup>

          <SettingsGroup icon={Palette} title={t("groups.look")} summary={t("summaries.look")} {...group("look")}>
            <div className="grid grid-cols-2 gap-2 max-[480px]:grid-cols-1">
              <ColourField label={t("colours.background")} value={colors.background} onChange={(background) => onDesign({ colors: { ...colors, background } })} />
              <ColourField label={t("colours.text")} value={colors.text} onChange={(text) => onDesign({ colors: { ...colors, text } })} />
            </div>
            <SizeField
              icon={Monitor}
              label={t("look.space")}
              value={design.space ?? 14}
              min={HEADER_SPACE.min}
              max={HEADER_SPACE.max}
              step={2}
              onChange={(space) => onDesign({ space })}
              onReset={design.space === undefined ? undefined : () => onDesign({ space: undefined })}
            />
            <ToggleRow label={t("look.fullWidth")} hint={t("look.fullWidthHint")} checked={design.fullWidth === true} onChange={(on) => onDesign({ fullWidth: on || undefined })} />
          </SettingsGroup>
        </>
      )}

      <SettingsGroup icon={ArrowUpDown} title={t("groups.sticky")} summary={t(`sticky.${design.sticky}.title`)} {...group("sticky")}>
        <fieldset disabled={disabled} className="flex flex-col gap-2">
          <legend className="sr-only">{t("groups.sticky")}</legend>
          {(["auto", "always", "off"] as const).map((sticky) => (
            <OptionCard key={sticky} name="header-sticky" title={t(`sticky.${sticky}.title`)} description={t(`sticky.${sticky}.hint`)} checked={design.sticky === sticky} onChange={() => onDesign({ sticky })} />
          ))}
        </fieldset>
      </SettingsGroup>

      {!code && (
        <SettingsGroup icon={Smartphone} title={t("groups.phone")} summary={t("summaries.phone")} {...group("phone")}>
          <ToggleRow label={t("phone.categories")} hint={t("phone.categoriesHint")} checked={phone.categories} onChange={(categories) => onDesign({ phone: { ...phone, categories } })} />
          <ToggleRow label={t("phone.brands")} checked={phone.brands} onChange={(brands) => onDesign({ phone: { ...phone, brands } })} />
          {/* The editor's own card: its rows are the menu as it is now. */}
          <fieldset disabled={disabled} className="contents">
            <MobileMenuEditor instance={setHeaderDesign(header, design)} onChange={(update) =>
                onHeader((now) => {
                  // The rows come from the menu as it is now; only the phone menu's own list is kept.
                  const { [MOBILE_MENU_PROP]: _, ...props } = now.props;
                  const { [MOBILE_MENU_PROP]: list } = update(setHeaderDesign(now, design)).props;
                  return { ...now, props: list === undefined ? props : { ...props, [MOBILE_MENU_PROP]: list } };
                })
              } pages={editorPages} locale={locales[0]!} focused={false} />
          </fieldset>
        </SettingsGroup>
      )}

      <SettingsGroup icon={PanelBottom} title={t("groups.bottomNav")} summary={t(bottomNav.checked ? "summaries.on" : "summaries.off")} {...group("bottomNav")}>
        <ToggleRow label={t("bottomNav.show")} hint={t("bottomNav.hint")} {...bottomNav} />
        {bottomNav.checked && (
          <fieldset disabled={disabled} className="contents">
            <BottomNavEditor instance={header} onChange={onHeader} pages={editorPages} locale={locales[0]!} focused={false} enabled />
          </fieldset>
        )}
      </SettingsGroup>
    </>
  );
}
