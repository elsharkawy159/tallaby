import type { ProductLocale } from "@/lib/product-translations";

export interface VariantLocalizedFields {
  title: string;
  option1?: string;
  option2?: string;
  option3?: string;
}

type OptionSlot = "option1" | "option2" | "option3";
const SLOTS: readonly OptionSlot[] = ["option1", "option2", "option3"];

/** The option names of the dashboard's preset kinds (`VARIANT_TYPE_PRESETS`), per language. */
const KIND_NAMES: Record<string, Record<ProductLocale, string>> = {
  color: { en: "Color", ar: "اللون" },
  size: { en: "Size", ar: "المقاس" },
  weight: { en: "Weight", ar: "الوزن" },
  material: { en: "Material", ar: "الخامة" },
  style: { en: "Style", ar: "التصميم" },
};

/** "Size: 100 ml" → name "Size", value "100 ml"; a bare value has no name. */
function splitOption(option: string): { name: string; value: string } {
  const match = option.match(/^(.+?):\s*(.+)$/);
  return match ? { name: match[1]!.trim(), value: match[2]!.trim() } : { name: "", value: option.trim() };
}

function optionKinds(record: Record<string, unknown> | null): (string | undefined)[] {
  const meta = record?.optionMeta;
  if (!Array.isArray(meta)) return [];
  return meta.map((entry) => (entry && typeof entry === "object" && typeof (entry as { kind?: unknown }).kind === "string" ? (entry as { kind: string }).kind : undefined));
}

/**
 * Fills the option slots `fields` leaves empty from the other language
 * (complaint 2026-12-02: a seller who wrote "المقاس: 100 ml" only in Arabic
 * lost the size picker once the store's main language became English). The
 * value is taken as written; the name is the option kind's name in `locale`
 * when the kind is a preset, else the other language's name. Slots already
 * set are never changed.
 */
function fillMissingOptions(
  fields: VariantLocalizedFields,
  other: Partial<VariantLocalizedFields> | undefined,
  kinds: readonly (string | undefined)[],
  locale: ProductLocale,
): VariantLocalizedFields {
  if (!other) return fields;
  let filled: VariantLocalizedFields | null = null;
  SLOTS.forEach((slot, index) => {
    if (fields[slot]?.trim()) return;
    const source = other[slot];
    if (typeof source !== "string" || !source.trim()) return;
    const { name, value } = splitOption(source);
    const kind = kinds[index];
    const localName = (kind && KIND_NAMES[kind]?.[locale]) || name;
    filled ??= { ...fields };
    filled[slot] = localName ? `${localName}: ${value}` : value;
  });
  return filled ?? fields;
}

export function getVariantDisplayFields(
  variant: {
    title?: string | null;
    option1?: string | null;
    option2?: string | null;
    option3?: string | null;
    localized?: unknown;
  },
  locale: ProductLocale
): VariantLocalizedFields {
  const localizedRecord =
    variant.localized &&
    typeof variant.localized === "object" &&
    !Array.isArray(variant.localized)
      ? (variant.localized as Record<string, VariantLocalizedFields>)
      : null;

  const base: VariantLocalizedFields = {
    title: variant.title ?? "",
    option1: variant.option1 ?? undefined,
    option2: variant.option2 ?? undefined,
    option3: variant.option3 ?? undefined,
  };

  const localized =
    localizedRecord?.[locale] ??
    localizedRecord?.en ??
    (locale === "en" ? base : undefined);

  if (!localized) {
    return base;
  }

  // The other language's options, for the slots this one leaves empty (the row's own columns are English).
  const otherLocale: ProductLocale = locale === "en" ? "ar" : "en";
  const other = localizedRecord?.[otherLocale] ?? (otherLocale === "en" ? base : undefined);
  return fillMissingOptions(localized, other, optionKinds(localizedRecord as Record<string, unknown> | null), locale);
}
