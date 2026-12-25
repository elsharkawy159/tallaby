const PICK = { ar: "اختار صورة من دول، أو ارفع صورتك.", en: "Pick one of these photos, or upload your own." } as const;
const UPLOAD = { ar: "ارفع صورتك من هنا.", en: "Upload your photo here." } as const;
const NOT_ALLOWED = { ar: "دورك في المتجر ده مش بيسمح بتغيير الصور دي. اطلبه من صاحب المتجر.", en: "Your role in this store can't change these photos. Ask the store owner." } as const;

/**
 * The reply above a photo card. When nothing changed yet, code writes it
 * (docs/ai.md rule 1): the small model says the photos are changed already
 * (measured 2026-12-25) or explains where to click. Pure.
 */
export function photoReply(
  result: { reply: string; applied: readonly unknown[]; photoAsks: readonly unknown[] },
  card: { places: readonly { photos: readonly unknown[] }[] } | null,
  message: string,
  uiLocale: "ar" | "en",
): string {
  if (!result.photoAsks.length || result.applied.length) return result.reply;
  const locale = /\p{Script=Arabic}/u.test(message) ? "ar" : /[a-z]/i.test(message) ? "en" : uiLocale;
  if (!card) return NOT_ALLOWED[locale];
  return (card.places.some((place) => place.photos.length > 0) ? PICK : UPLOAD)[locale];
}
