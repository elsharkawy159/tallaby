/**
 * A partner types their own name, and the merchant they invite reads it. Nobody may read
 * "Tallaby Support" there: a partner doesn't work at Tallaby (ROADMAP.md F-202d). Pure, safe
 * on the client.
 */

/** Letters that look like the ones of "tallaby", in small letters and without accents. */
const LATIN: Record<string, string> = Object.fromEntries(
  Object.entries({ t: "тτᴛ7", a: "аαλɑᴀ4@", l: "iı1|іӏιʟ!łƚɫ", b: "вβьƅʙ8", y: "уүγυʏ" }).flatMap(([letter, others]) => [...others].map((other) => [other, letter])),
);
/** The ways to write the letters of «طلبي», without their marks. */
const ARABIC: Record<string, string> = { ى: "ي", ی: "ي", ے: "ي", ې: "ي", ڵ: "ل", پ: "ب", ٮ: "ب" };

/** Letters in a black circle or square, which NFKD leaves as they are. */
const plainBoxed = (text: string) => text.replace(/[🅐-🅩🅰-🆉]/gu, (sign) => String.fromCharCode(97 + ((sign.codePointAt(0)! - 0x1f150) % 32)));

/** Real family names that hold «طلبي», or would with the next word. */
const REAL = new Set(["المطلبي", "مطلبي", "المطلب", "مطلب"]);

/**
 * Whether a name holds "tallaby" or «طلبي», also with spaces, signs or invisible characters
 * between the letters, or with letters that only look the same. Names people really have
 * («المطلبي», «محمد طلب يوسف») are left out. One name too many costs a partner their name in the
 * email, never the invite.
 */
export function looksLikeStaff(name: string): boolean {
  const words = [...plainBoxed(name.normalize("NFKD")).toLowerCase()]
    .map((sign) => LATIN[sign] ?? ARABIC[sign] ?? sign)
    .join("")
    .replace(/[\p{M}\p{DI}ـ]/gu, "")
    .split(/\P{L}+/u)
    .filter((word) => !REAL.has(word));
  // «طلب يوسف» is two names; «طلب ي» is a trick.
  const plain = words.reduce((text, word) => text + (text.endsWith("طلب") && /^ي./u.test(word) ? " " : "") + word, "");
  return plain.includes("tallaby") || plain.includes("طلبي");
}

/** A partner's name for a merchant to read. Null: say "a Tallaby partner" without a name. */
export const partnerName = (name: string): string | null => (looksLikeStaff(name) ? null : name);
