"use client";

import { REGIONAL_CURRENCY_CODES, STORE_CURRENCIES, STORE_CURRENCY_CODES, currencyLabelHtml, currencyLabelText, type CurrencyLabel, type StoreCurrency } from "@workspace/lib";
import { languageName } from "@workspace/lib/i18n/store-languages";
import { COLOR_FIELDS, PALETTE_PRESETS, RADIUS_OPTIONS, SPACING_OPTIONS, WIDTH_OPTIONS, applyPairing, applyPreset, isHexColor, matchPreset } from "@workspace/store-editor/lib/design.lib";
import { FONT_PAIRINGS, findFontPairing, storeFontFamily } from "@workspace/store-sections/fonts";
import { SOCIAL_PLATFORMS } from "@workspace/store-sections/social";
import { Input } from "@workspace/ui/components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Switch } from "@workspace/ui/components/switch";
import { Textarea } from "@workspace/ui/components/textarea";
import { cn } from "@workspace/ui/lib/utils";
import { Choice, Field, Group, ImageField, SocialIcon } from "./site-settings-fields.client";
import type { DesignValues, DetailsValues, SeoValues, SocialRow } from "./site-settings.dto";

/** The four forms of the Website settings tab. They hold no state: `SiteSettingsEditor` does. */

const PRESET_NAMES: Record<string, string> = {
  classic: "Tallaby Classic",
  ocean: "Ocean",
  forest: "Forest",
  sunset: "Sunset",
  berry: "Berry",
  midnight: "Midnight",
  rose: "Rose",
  sand: "Sand",
};

const COLOR_LABELS: Record<string, { label: string; hint: string }> = {
  primary: { label: "Primary", hint: "Buttons, links and the header" },
  accent: { label: "Accent", hint: "Badges, sale tags and highlights" },
  secondary: { label: "Panel", hint: "Light background of cards and bands" },
  background: { label: "Page background", hint: "Behind every section" },
  foreground: { label: "Text", hint: "Headings and body text" },
  muted: { label: "Soft text", hint: "Captions and secondary text" },
  border: { label: "Lines", hint: "Borders and dividers" },
};

export function DetailsForm({ storeId, value, onChange }: { storeId: string; value: DetailsValues; onChange: (v: DetailsValues) => void }) {
  const set = <K extends keyof DetailsValues>(key: K, next: DetailsValues[K]) => onChange({ ...value, [key]: next });
  const toggleLocale = (locale: "ar" | "en", on: boolean) => {
    const locales = on ? [...new Set([...value.supportedLocales, locale])] : value.supportedLocales.filter((l) => l !== locale);
    // The store opens in Arabic or English (F-144a), so one of them stays on; extra languages are kept as they are.
    const opensIn = locales.includes(value.defaultLocale) ? value.defaultLocale : (["ar", "en"] as const).find((l) => locales.includes(l));
    if (!opensIn) return;
    onChange({ ...value, supportedLocales: locales, defaultLocale: opensIn });
  };
  const currencies = [...REGIONAL_CURRENCY_CODES, ...STORE_CURRENCY_CODES.filter((c) => !REGIONAL_CURRENCY_CODES.includes(c))];

  return (
    <>
      <Group title="Identity">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="sd-name" label="Store name" error={value.name.trim() ? undefined : "The store needs a name."}>
            <Input id="sd-name" value={value.name} maxLength={80} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="sd-cat-ar" label="Category (Arabic)">
              <Input id="sd-cat-ar" dir="rtl" value={value.storeCategoryAr} maxLength={80} onChange={(e) => set("storeCategoryAr", e.target.value)} placeholder="ملابس" />
            </Field>
            <Field id="sd-cat-en" label="Category (English)">
              <Input id="sd-cat-en" value={value.storeCategory} maxLength={80} onChange={(e) => set("storeCategory", e.target.value)} placeholder="Fashion" />
            </Field>
          </div>
          <Field id="sd-desc" label="About the store" hint={`${value.description.length}/2000. Shown in the footer and on the marketplace.`} className="sm:col-span-2">
            <Textarea id="sd-desc" rows={3} maxLength={2000} value={value.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
        </div>
      </Group>

      <Group title="Logo and images" description="Upload adds the file to this store's media library.">
        <div className="grid gap-4 lg:grid-cols-2">
          <ImageField storeId={storeId} id="sd-logo" label="Logo" hint="Header and footer. Square or wide, transparent PNG or SVG works best." value={value.logoUrl} onChange={(v) => set("logoUrl", v)} />
          <ImageField storeId={storeId} id="sd-favicon" label="Browser icon" hint="The small icon in the browser tab. Square, at least 64 px." value={value.faviconUrl} onChange={(v) => set("faviconUrl", v)} />
          <ImageField storeId={storeId} id="sd-banner" label="Banner" hint="The store's cover on the marketplace." value={value.bannerUrl} onChange={(v) => set("bannerUrl", v)} shape="wide" />
        </div>
      </Group>

      <Group title="Contact" description="Shown on the website. Leave a field empty to hide it.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="sd-phone" label="Phone">
            <Input id="sd-phone" dir="ltr" inputMode="tel" value={value.phone} onChange={(e) => set("phone", e.target.value)} placeholder="01xxxxxxxxx" />
          </Field>
          <Field id="sd-wa" label="WhatsApp">
            <Input id="sd-wa" dir="ltr" inputMode="tel" value={value.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="01xxxxxxxxx" />
          </Field>
          <Field id="sd-email" label="Email">
            <Input id="sd-email" dir="ltr" type="email" value={value.email} onChange={(e) => set("email", e.target.value)} placeholder="hello@store.com" />
          </Field>
        </div>
      </Group>

      <Group title="Language and currency">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <p className="text-xs font-medium">Languages</p>
            <div className="flex gap-4 pt-1.5">
              {(["ar", "en"] as const).map((locale) => (
                <label key={locale} className="flex items-center gap-2 text-sm">
                  <Switch checked={value.supportedLocales.includes(locale)} onCheckedChange={(on) => toggleLocale(locale, on)} />
                  {locale === "ar" ? "Arabic" : "English"}
                </label>
              ))}
            </div>
            {value.supportedLocales.some((l) => l !== "ar" && l !== "en") && (
              <p className="text-xs text-muted-foreground">
                Also: {value.supportedLocales.filter((l) => l !== "ar" && l !== "en").map((l) => languageName(l, "en")).join(", ")}
              </p>
            )}
          </div>
          <Field id="sd-default-locale" label="Opens in">
            <Select value={value.defaultLocale} onValueChange={(v) => set("defaultLocale", v as "ar" | "en")}>
              <SelectTrigger id="sd-default-locale" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {value.supportedLocales.filter((l): l is "ar" | "en" => l === "ar" || l === "en").map((locale) => (
                  <SelectItem key={locale} value={locale}>
                    {locale === "ar" ? "Arabic" : "English"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field id="sd-currency" label="Currency">
              <Select
                value={value.currency}
                onValueChange={(v) => {
                  const currency = v as StoreCurrency;
                  onChange({ ...value, currency, currencyLabel: STORE_CURRENCIES[currency][0] as CurrencyLabel });
                }}
              >
                <SelectTrigger id="sd-currency" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="sd-currency-label" label="Price label">
              <Select value={value.currencyLabel} onValueChange={(v) => set("currencyLabel", v as CurrencyLabel)}>
                <SelectTrigger id="sd-currency-label" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STORE_CURRENCIES[value.currency].map((label) => (
                    <SelectItem key={label} value={label} textValue={currencyLabelText(label, "en")}>
                      {/* Fixed list, never free text; one label is an icon. */}
                      <span dangerouslySetInnerHTML={{ __html: currencyLabelHtml(label, "en") }} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">The currency changes only how prices are labelled. Amounts are not converted.</p>
      </Group>
    </>
  );
}

export function BrandForm({ value, onChange }: { value: DesignValues; onChange: (v: DesignValues) => void }) {
  const preset = matchPreset(value.colors);
  const pairing = findFontPairing(value.typography);
  const setColor = (key: string, color: string) => {
    const colors = { ...value.colors } as Record<string, string>;
    if (!color) delete colors[key];
    else colors[key] = color;
    onChange({ ...value, colors });
  };
  const setSpacing = (key: "borderRadius" | "containerMaxWidth" | "sectionPaddingY", v: number | undefined) => {
    const spacing = { ...value.spacing } as Record<string, number>;
    if (v === undefined) delete spacing[key];
    else spacing[key] = v;
    onChange({ ...value, spacing });
  };

  return (
    <>
      <Group title="Palette" description="A starting point. Each colour can be changed below.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PALETTE_PRESETS.map((p) => {
            const colors = [p.colors.primary ?? "#145163", p.colors.accent ?? "#fdad28", p.colors.secondary ?? "#f2f5f4"];
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...value, colors: applyPreset(value.colors, p.id) })}
                className={cn(
                  "flex items-center gap-2 rounded-lg border p-2 text-start text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-primary-soft ring-1 ring-primary" : "hover:border-foreground/30",
                )}
              >
                <span className="flex h-6 w-9 shrink-0 overflow-hidden rounded" aria-hidden>
                  {colors.map((c) => (
                    <span key={c} className="flex-1" style={{ background: c }} />
                  ))}
                </span>
                <span className="truncate">{PRESET_NAMES[p.id] ?? p.id}</span>
              </button>
            );
          })}
        </div>
      </Group>

      <Group title="Colours" description="Empty means the Tallaby Classic colour.">
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          {COLOR_FIELDS.map(({ key, classic }) => {
            const raw = (value.colors as Record<string, string | undefined>)[key] ?? "";
            const valid = !raw || isHexColor(raw);
            const meta = COLOR_LABELS[key] ?? { label: key, hint: "" };
            return (
              <div key={key} className="flex items-center gap-3">
                <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-md border shadow-inner" style={{ background: valid && raw ? raw : classic }}>
                  <span className="sr-only">Pick {meta.label}</span>
                  <input
                    type="color"
                    value={valid && raw && raw.length === 7 ? raw : classic}
                    onChange={(e) => setColor(key, e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{meta.label}</span>
                    {raw && (
                      <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setColor(key, "")}>
                        Reset
                      </button>
                    )}
                  </div>
                  <Input
                    dir="ltr"
                    aria-label={`${meta.label} hex`}
                    value={raw}
                    placeholder={classic}
                    onChange={(e) => setColor(key, e.target.value.trim())}
                    className={cn("mt-1 h-7 font-mono text-xs", !valid && "border-destructive")}
                  />
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{valid ? meta.hint : "Use a hex colour such as #145163."}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Group>

      <Group title="Fonts" description="Heading and body fonts, chosen to read well in Arabic and English.">
        <div className="grid gap-2 sm:grid-cols-2">
          {FONT_PAIRINGS.map((p) => {
            const active = pairing.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...value, typography: applyPairing(value.typography, p) })}
                className={cn(
                  "rounded-lg border px-3 py-2 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "border-primary bg-primary-soft ring-1 ring-primary" : "hover:border-foreground/30",
                )}
              >
                <span className="block text-base font-semibold" style={{ fontFamily: storeFontFamily(p.heading) ?? undefined }}>
                  متجر أنيق Aa
                </span>
                <span className="block text-xs text-muted-foreground">
                  {p.heading === p.body ? p.heading : `${p.heading} with ${p.body}`}
                </span>
              </button>
            );
          })}
        </div>
      </Group>

      <Group title="Shape and spacing">
        <div className="grid gap-4 sm:grid-cols-3">
          <Choice
            label="Corners"
            options={RADIUS_OPTIONS.map((r) => ({ id: String(r), label: r === 0 ? "Square" : `${r}px` }))}
            value={value.spacing.borderRadius === undefined ? "" : String(value.spacing.borderRadius)}
            onChange={(id) => setSpacing("borderRadius", id === "" ? undefined : Number(id))}
            allowClear
          />
          <Choice
            label="Page width"
            options={WIDTH_OPTIONS.map((o) => ({ id: o.id, label: o.id === "narrow" ? "Narrow" : o.id === "wide" ? "Wide" : "Standard" }))}
            value={WIDTH_OPTIONS.find((o) => o.value === value.spacing.containerMaxWidth)?.id ?? "standard"}
            onChange={(id) => setSpacing("containerMaxWidth", WIDTH_OPTIONS.find((o) => o.id === id)?.value)}
          />
          <Choice
            label="Space between sections"
            options={SPACING_OPTIONS.map((o) => ({ id: o.id, label: o.id === "compact" ? "Compact" : o.id === "airy" ? "Airy" : "Standard" }))}
            value={SPACING_OPTIONS.find((o) => o.value === value.spacing.sectionPaddingY)?.id ?? "standard"}
            onChange={(id) => setSpacing("sectionPaddingY", SPACING_OPTIONS.find((o) => o.id === id)?.value)}
          />
        </div>
      </Group>
    </>
  );
}

export function SocialForm({ rows, errors, onChange }: { rows: SocialRow[]; errors: Record<string, boolean>; onChange: (rows: SocialRow[]) => void }) {
  const update = (index: number, patch: Partial<SocialRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const linked = rows.filter((row) => row.value.trim()).length;
  return (
    <Group
      title={`Accounts (${linked} linked)`}
      description="Paste a link or type the handle. Each link can only point at its own platform. Turn a link off to hide it without deleting it."
    >
      <ul className="divide-y rounded-lg border">
        {rows.map((row, index) => {
          const platform = SOCIAL_PLATFORMS.find((p) => p.key === row.platform);
          if (!platform) return null;
          const id = `social-${row.platform}`;
          const filled = row.value.trim() !== "";
          return (
            <li key={row.platform} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <label htmlFor={id} className="flex w-36 shrink-0 items-center gap-2 text-sm font-medium">
                <SocialIcon platform={row.platform} className={cn("size-5", !filled && "opacity-40 grayscale")} />
                {platform.label.en}
              </label>
              <div className="min-w-0 flex-1">
                <Input
                  id={id}
                  dir="ltr"
                  value={row.value}
                  placeholder={platform.placeholder}
                  aria-invalid={errors[row.platform] || undefined}
                  onChange={(e) => update(index, { value: e.target.value })}
                  className={cn("h-8 text-sm", errors[row.platform] && "border-destructive")}
                />
                {errors[row.platform] && <p className="mt-1 text-xs text-destructive-foreground">This isn&apos;t a {platform.label.en} link or handle.</p>}
              </div>
              <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={row.enabled} disabled={!filled} onCheckedChange={(enabled) => update(index, { enabled })} aria-label={`Show ${platform.label.en} on the website`} />
                Shown
              </label>
            </li>
          );
        })}
      </ul>
    </Group>
  );
}

export function SeoForm({ storeId, storeName, value, onChange }: { storeId: string; storeName: string; value: SeoValues; onChange: (v: SeoValues) => void }) {
  const set = <K extends keyof SeoValues>(key: K, next: SeoValues[K]) => onChange({ ...value, [key]: next });
  const templateBad = value.titleTemplate.trim() !== "" && value.titleTemplate.split("%s").length !== 2;
  const tokenBad = value.googleSiteVerification.trim() !== "" && !/^[A-Za-z0-9_-]{10,100}$/.test(value.googleSiteVerification.trim());
  return (
    <>
      <Group title="Search results">
        <Field
          id="seo-title"
          label="Page title pattern"
          error={templateBad ? "Put %s exactly once, where the page name goes." : undefined}
          hint={`%s is the page name. Empty uses “%s | ${storeName}”.`}
        >
          <Input id="seo-title" value={value.titleTemplate} maxLength={120} placeholder={`%s | ${storeName}`} onChange={(e) => set("titleTemplate", e.target.value)} />
        </Field>
        <Field id="seo-desc" label="Description" hint={`${value.description.length}/320. Around 150 characters shows in full on Google.`}>
          <Textarea id="seo-desc" rows={3} maxLength={320} value={value.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <label className="flex items-start justify-between gap-4 rounded-lg border p-3">
          <span>
            <span className="block text-sm font-medium">Show in search engines</span>
            <span className="block text-xs text-muted-foreground">Off asks Google and others not to list the store, and removes its sitemap.</span>
          </span>
          <Switch checked={value.indexing} onCheckedChange={(on) => set("indexing", on)} />
        </label>
      </Group>

      <Group title="Sharing" description="The picture shown when someone shares the store on WhatsApp, Facebook or X.">
        <ImageField
          storeId={storeId}
          id="seo-image"
          label="Share image"
          hint="1200 × 630 px works everywhere."
          value={value.shareImageUrl}
          onChange={(v) => set("shareImageUrl", v)}
          shape="wide"
        />
      </Group>

      <Group title="Google Search Console">
        <Field
          id="seo-gsc"
          label="Verification code"
          error={tokenBad ? "Paste only the code from content=\"…\", 10–100 letters, digits, - or _." : undefined}
          hint="From the HTML tag method. Paste only the content value, not the whole tag."
        >
          <Input id="seo-gsc" dir="ltr" className="font-mono text-xs" value={value.googleSiteVerification} onChange={(e) => set("googleSiteVerification", e.target.value)} />
        </Field>
      </Group>
    </>
  );
}
