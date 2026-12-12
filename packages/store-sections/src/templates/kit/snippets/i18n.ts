/** Build-time helper: a fixed word in both languages, picked at render time by `shop.locale`. */
export const tr = (ar: string, en: string): string => `{% if shop.locale == "ar" %}${ar}{% else %}${en}{% endif %}`;

/** A schema label or default in both languages. */
export const bi = (ar: string, en: string) => ({ ar, en });
