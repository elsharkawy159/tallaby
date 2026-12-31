/*
 * Text a merchant, a partner or an admin typed, shown in a Tallaby email or on the page an email
 * opens. Mail apps turn a typed link, email or phone number into something to tap, escaped or
 * not, so text that holds one isn't shown at all. Pure, safe on the client.
 */

/** Characters nobody sees. They can split a link so that a check misses it. */
const INVISIBLE = /[\p{Default_Ignorable_Code_Point}\p{Cf}]/gu;
/** The same, but for what real text needs: U+200C (Persian) and the variation selectors of emoji. */
const HIDDEN = /(?![\u200C\uFE0E\uFE0F])[\p{Default_Ignorable_Code_Point}\p{Cf}]/gu;
/** `Dr.Ahmed`, `No.One`, `د.أحمد`: a title or a short word, then a name that starts with a capital or has no capitals. */
const TITLE = /(?<![\p{L}\p{M}\p{N}.@/-])([Dd]r|[Mm]rs?|[Mm]s|[Nn]o|[Ss]t|[Ee]ng|[Pp]rof|[دمأ])\.(?=[\p{Lu}\p{Lo}])/gu;

const LINK_OR_EMAIL = /@|:\/\/|www\.|[\p{L}\p{M}\p{N}]\.[\p{L}\p{M}]{2,}/iu;
/** Seven digits of any script with only signs or spaces between them: a phone, an ID or an account number. */
const LONG_NUMBER = /\p{Nd}(?:[^\p{L}\p{N}]{0,6}\p{Nd}){6}/u;

/** `text` as plain text, or null when it holds a link, an email or a long number. */
export function withoutContacts(text: string): string | null {
  // With a space after the dot, no mail app reads a title and a name as a link.
  const shown = text.replace(HIDDEN, "").replace(TITLE, "$1. ").trim();
  // NFKC turns full-width letters, digits and signs into plain ones; the ideographic full stop also works as a dot in a link.
  const plain = shown.replace(INVISIBLE, "").normalize("NFKC").replace(/。/g, ".");
  return LINK_OR_EMAIL.test(plain) || LONG_NUMBER.test(plain) ? null : shown;
}

const NAME_MAX = 60;

/** A name as one line of plain text; null when there is none to show. */
export function shownName(name: string | null): string | null {
  const text = withoutContacts((name ?? "").replace(/\s+/g, " "));
  if (!text) return null;
  const letters = [...text];
  return letters.length > NAME_MAX ? `${letters.slice(0, NAME_MAX - 1).join("")}…` : text;
}

/*
 * A partner types their own name, and the merchant they invite reads it. Nobody may read
 * "Tallaby Support" there: a partner doesn't work at Tallaby (ROADMAP.md F-202d).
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

/**
 * The name of who invites a merchant, for the email and the page behind it (ROADMAP.md F-202d).
 * Null: they typed a number, a link or an email, or a partner typed Tallaby's own name.
 */
export const inviterName = (kind: "partner" | "employee", name: string | null): string | null =>
  kind === "partner" && looksLikeStaff(name ?? "") ? null : shownName(name);
