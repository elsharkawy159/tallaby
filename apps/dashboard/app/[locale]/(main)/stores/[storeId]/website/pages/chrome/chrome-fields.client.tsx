"use client";

import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Monitor, RotateCcw, Smartphone, type LucideIcon } from "lucide-react";
import { Slider } from "@workspace/ui/components/slider";
import type { SiteLocale } from "@workspace/store-sections";
import { chromeText, type ChromeDevice, type ChromeText } from "@workspace/store-sections/render";
import type { EditorBrand, EditorCategory } from "@workspace/store-editor/editor.dto";
import { Field, IconButton, IconTile, NativeSelect, TextArea, TextInput, Toggle } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { allTargets, categoryPath, type LinkTarget, type LinkTargets } from "./chrome.lib";

/** What every field of the page needs of the store. */
export type ChromeData = {
  storeId: string;
  disabled: boolean;
  /** The languages to write in, the store's first one first. */
  locales: SiteLocale[];
  targets: LinkTargets;
  categories: EditorCategory[];
  brands: EditorBrand[];
};

const ChromeDataContext = createContext<ChromeData | null>(null);
export const ChromeDataProvider = ChromeDataContext.Provider;
export function useChromeData(): ChromeData {
  const data = useContext(ChromeDataContext);
  if (!data) throw new Error("useChromeData needs ChromeDataProvider");
  return data;
}

/** One group of settings: its title and what it is set to now, opening in place. */
export function SettingsGroup({
  icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  icon: LucideIcon;
  title: string;
  summary?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="[&+&]:border-t [&+&]:border-(--s-line-soft)">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-start transition-colors duration-150 hover:bg-(--s-tint) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--s-primary)"
        >
          <IconTile icon={icon} tone={open ? "solid" : undefined} className="size-9 [&_svg]:size-[17px]" />
          <span className="min-w-0 flex-1">
            <b className="block text-sm font-bold text-(--s-ink)">{title}</b>
            {summary && <small className="block truncate text-xs font-normal text-(--s-subtle)">{summary}</small>}
          </span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-(--s-subtle) transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")} />
        </button>
      </h3>
      {/* Not drawn while closed: a group can hold long lists. */}
      <div id={id} hidden={!open} className="px-4 pb-5">
        {open && <div className="flex flex-col gap-4 pt-1">{children}</div>}
      </div>
    </section>
  );
}

export function ToggleRow({ label, hint, checked, disabled, onChange }: { label: string; hint?: ReactNode; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  const data = useChromeData();
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="min-w-0">
        <b className="block text-(length:--s-fs-md) font-semibold text-(--s-text)">{label}</b>
        {hint && <small className="block text-pretty text-xs text-(--s-faint)">{hint}</small>}
      </span>
      <Toggle aria-label={label} checked={checked} disabled={data.disabled || disabled} onCheckedChange={onChange} />
    </div>
  );
}

/** One thing shown or hidden on computers and on phones. */
export function DeviceRow({ icon: Icon, label, shown, onChange }: { icon: LucideIcon; label: string; shown: Record<ChromeDevice, boolean>; onChange: (device: ChromeDevice, on: boolean) => void }) {
  const t = useTranslations("headerFooter");
  const { disabled } = useChromeData();
  return (
    <div className="flex items-center gap-3">
      <Icon aria-hidden className="size-[17px] shrink-0 text-(--s-subtle)" />
      <b className="min-w-0 flex-1 text-(length:--s-fs-md) font-semibold text-(--s-text)">{label}</b>
      <span className="flex gap-1.5">
        {([["desktop", Monitor], ["mobile", Smartphone]] as const).map(([device, Device]) => (
          <button
            key={device}
            type="button"
            aria-pressed={shown[device]}
            disabled={disabled}
            onClick={() => onChange(device, !shown[device])}
            title={t(`devices.${device}`)}
            aria-label={`${label}: ${t(`devices.${device}`)}`}
            className="grid h-(--s-h-sm) w-11 cursor-pointer place-items-center rounded-xl border-[1.5px] border-(--s-field) bg-(--s-surface) text-(--s-faint) transition-colors duration-150 hover:border-(--s-outline) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--s-primary) disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-(--s-primary) aria-pressed:bg-(--s-tint) aria-pressed:text-(--s-primary) max-[600px]:h-10"
          >
            <Device aria-hidden className="size-4" />
          </button>
        ))}
      </span>
    </div>
  );
}

/** Text in each of the store's languages: one field for a store with one. */
export function TextsField({
  label,
  hint,
  value,
  onChange,
  maxLength = 80,
  long = false,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: ChromeText | undefined;
  onChange: (value: ChromeText) => void;
  maxLength?: number;
  long?: boolean;
  placeholder?: ChromeText;
}) {
  const t = useTranslations("headerFooter");
  const { locales, disabled } = useChromeData();
  const id = useId();
  const Input = long ? TextArea : TextInput;
  return (
    <div className="flex flex-col gap-2.5">
      {locales.map((locale, i) => (
        <Field key={locale} label={locales.length > 1 ? `${label} (${t(`languages.${locale}`)})` : label} htmlFor={`${id}-${locale}`} note={i === locales.length - 1 ? hint : undefined}>
          <Input
            id={`${id}-${locale}`}
            dir={locale === "ar" ? "rtl" : "ltr"}
            lang={locale}
            value={value?.[locale] ?? ""}
            maxLength={maxLength}
            disabled={disabled}
            placeholder={placeholder?.[locale]}
            onChange={(event: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onChange({ ...value, [locale]: event.target.value })}
            className={long ? "min-h-20" : "h-(--s-h-lg)"}
          />
        </Field>
      ))}
    </div>
  );
}

const CUSTOM = "custom";

/** Where a link leads: a place in the store picked from a list, or any address. */
export function LinkField({ label, href, onChange, optional }: { label?: string; href: string; onChange: (href: string, target?: LinkTarget, before?: LinkTarget) => void; /** The first choice is "no link". */ optional?: boolean }) {
  const t = useTranslations("headerFooter.link");
  const locale = useLocale();
  const { targets, categories, disabled } = useChromeData();
  const id = useId();
  const known = allTargets(targets).find((target) => target.href === href);
  const [typing, setTyping] = useState(Boolean(href) && !known);
  const custom = typing || (Boolean(href) && !known);
  const paths = new Map(categories.map((c) => [`/products?category=${encodeURIComponent(c.id)}`, categoryPath(c, categories, locale)]));
  return (
    <Field label={label ?? t("label")} htmlFor={id}>
      <NativeSelect
        id={id}
        className="h-(--s-h-lg)"
        disabled={disabled}
        value={custom ? CUSTOM : href}
        onChange={(event) => {
          const next = event.target.value;
          setTyping(next === CUSTOM);
          if (next === CUSTOM) onChange("", undefined, known);
          else onChange(next, allTargets(targets).find((target) => target.href === next), known);
        }}
      >
        {(optional || !href) && <option value="">{t(optional ? "none" : "choose")}</option>}
        {(["places", "pages", "categories", "brands"] as const).map(
          (group) =>
            targets[group].length > 0 && (
              <optgroup key={group} label={t(group)}>
                {targets[group].map((target) => (
                  <option key={target.href} value={target.href}>
                    {paths.get(target.href) ?? chromeText(target.name, locale)}
                  </option>
                ))}
              </optgroup>
            ),
        )}
        <option value={CUSTOM}>{t("custom")}</option>
      </NativeSelect>
      {custom && <TextInput dir="ltr" inputMode="url" className="h-(--s-h-lg)" aria-label={t("custom")} placeholder="https://" value={href} maxLength={2048} disabled={disabled} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  );
}

const HEX = /^#[0-9a-f]{6}$/i;

/** A colour, or the theme's own when empty. */
export function ColourField({ label, value, onChange }: { label: string; value: string | undefined; onChange: (value: string | undefined) => void }) {
  const t = useTranslations("headerFooter");
  const { disabled } = useChromeData();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2.5 rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface) px-2.5 py-2">
      <label
        className={cn("relative size-[34px] shrink-0 cursor-pointer overflow-hidden rounded-[10px] border border-black/10", !value && "bg-[repeating-conic-gradient(var(--s-fill)_0_25%,transparent_0_50%)] bg-size-[10px_10px]")}
        style={value ? { background: value } : undefined}
      >
        <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={value ?? "#ffffff"} disabled={disabled} aria-label={label} onChange={(event) => onChange(event.target.value)} />
      </label>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[13px] font-bold text-(--s-text)">{label}</b>
        <input
          dir="ltr"
          className="h-6 w-full bg-transparent font-montserrat text-[11.5px] font-medium uppercase text-(--s-subtle) outline-none placeholder:normal-case placeholder:text-(--s-faint) focus:text-(--s-text) rtl:text-end"
          placeholder={t("themeColour")}
          value={draft ?? value ?? ""}
          disabled={disabled}
          maxLength={7}
          aria-label={`${label} (hex)`}
          onChange={(event) => {
            const next = event.target.value.trim();
            // Half-typed colours stay in the field until they are whole.
            setDraft(HEX.test(next) || !next ? null : next);
            if (HEX.test(next)) onChange(next.toLowerCase());
            else if (!next) onChange(undefined);
          }}
          onBlur={() => setDraft(null)}
        />
      </span>
      {value && (
        <IconButton disabled={disabled} onClick={() => onChange(undefined)} aria-label={`${t("useTheme")}: ${label}`} title={t("useTheme")} className="size-8 max-[600px]:size-10">
          <RotateCcw className="!size-3.5" aria-hidden />
        </IconButton>
      )}
    </div>
  );
}

/** A size in pixels. `onReset` shows while the seller changed it. */
export function SizeField({ icon: Icon, label, value, min, max, step = 1, onChange, onReset }: { icon?: LucideIcon; label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void; onReset?: () => void }) {
  const t = useTranslations("headerFooter");
  const { disabled } = useChromeData();
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex min-h-8 items-center gap-2 text-[13px]">
        {Icon && <Icon aria-hidden className="size-4 text-(--s-subtle)" />}
        <span className="min-w-0 flex-1 font-semibold text-(--s-text)">{label}</span>
        <span className="tabular-nums text-(--s-subtle)">{t("pixels", { value })}</span>
        {onReset && (
          <IconButton disabled={disabled} onClick={onReset} aria-label={`${t("useTheme")}: ${label}`} title={t("useTheme")} className="size-8 max-[600px]:size-10">
            <RotateCcw className="!size-3.5" aria-hidden />
          </IconButton>
        )}
      </div>
      <Slider aria-label={label} min={min} max={max} step={step} value={[value]} disabled={disabled} onValueChange={([next]) => next !== undefined && onChange(next)} />
    </div>
  );
}
