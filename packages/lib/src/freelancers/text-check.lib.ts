/**
 * The automatic check of what people write on Tallaby Talent (ROADMAP.md
 * F-189, design §6): contact details and bad words. Pure and without AI, so it
 * is instant and gives the same answer every time. The server decides; a page
 * may run it too, as a hint. It can't read text inside pictures.
 */
export type TalentTextKind = "phone" | "email" | "link" | "handle" | "word";
export type TalentTextProblem = { kind: TalentTextKind; /** The exact part, as it was typed. */ match: string };
export type TalentFieldProblem = TalentTextProblem & { field: string };

/* ── Cleaning ──────────────────────────────────────────────────────────── */

/** Direction marks, zero-width characters, tashkeel, the stretching kashida, emoji parts. */
const SKIP = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u0610-\u061a\u0640\u064b-\u065f\u0670\ufe0f\u20e3]/;
const SAME: Record<string, string> = {
  أ: "ا", إ: "ا", آ: "ا", ٱ: "ا", ى: "ي", ی: "ي", ة: "ه", ک: "ك",
  // Cyrillic letters that look Latin.
  а: "a", е: "e", о: "o", р: "p", с: "c", у: "y", х: "x", к: "k", м: "m", т: "t", в: "b", н: "h", і: "i", ѕ: "s", ј: "j",
};

type Cleaned = { text: string; /** Where each character starts and ends in the original. */ from: number[]; to: number[] };

function clean(original: string): Cleaned {
  let text = "";
  const from: number[] = [];
  const to: number[] = [];
  let at = 0;
  for (const char of original) {
    const end = at + char.length;
    if (!SKIP.test(char)) {
      const plain = char.normalize("NFKC").toLowerCase().replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));
      const same = SAME[plain] ?? plain;
      text += same;
      for (let i = 0; i < same.length; i++) {
        from.push(at);
        to.push(end);
      }
    }
    at = end;
  }
  return { text, from, to };
}

/* ── Phone numbers ─────────────────────────────────────────────────────── */

const DIGIT_WORDS: Record<string, string> = {
  صفر: "0", زيرو: "0", واحد: "1", اثنان: "2", اثنين: "2", اتنين: "2", ثلاثه: "3", تلاته: "3", اربعه: "4", خمسه: "5", سته: "6", سبعه: "7", ثمانيه: "8", تمانيه: "8", تسعه: "9",
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
};
const DIGIT = new RegExp(`(?<!\\p{L})(?:${Object.keys(DIGIT_WORDS).join("|")})(?!\\p{L})|\\d+`, "gu");
const DATE = /(?<!\d)(?:\d{1,2}([/.-])\d{1,2}\1\d{4}|\d{4}([/.-])\d{1,2}\2\d{1,2})(?!\d)/g;
/** What people put between the digits of one number. */
const BETWEEN = /^[\s\-.,_/\\|*()+~]{0,6}$/;
/** Whole numbers: Egypt, the Gulf, `00` and a country, and landlines with their city code. */
const PHONE = /^(?:01[0125]\d{8}|201[0125]\d{8}|05\d{8}|9(?:66|71|65|74|73|68)\d{8,9}|00[1-9]\d{8,12}|0[2-9]\d{7,8})$/;
const PHONE_MAX = 15;

type Found = { start: number; end: number };

function findPhone(cleaned: string): Found | null {
  const text = cleaned.replace(DATE, (date) => "#".repeat(date.length));
  const tokens = [...text.matchAll(DIGIT)].map((m) => ({ digits: DIGIT_WORDS[m[0]] ?? m[0], start: m.index, end: m.index + m[0].length }));
  for (let first = 0; first < tokens.length; first++) {
    const head = tokens[first]!;
    const before = first > 0 ? text.slice(tokens[first - 1]!.end, head.start) : "";
    // "1,050 100": the 050 belongs to a price.
    if (head.digits.length === 3 && (before === "," || before === ".") && tokens[first - 1]!.digits.length <= 3 && !head.digits.startsWith("01")) continue;
    const plus = text[head.start - 1] === "+";
    if (!plus && !/^[0129]/.test(head.digits)) continue;
    let digits = "";
    let spelled = true;
    let years = true;
    for (let last = first; last < tokens.length; last++) {
      const token = tokens[last]!;
      if (last > first && !BETWEEN.test(text.slice(tokens[last - 1]!.end, token.start))) break;
      digits += token.digits;
      spelled &&= token.digits.length <= 2;
      years &&= /^(?:19|20)\d\d$/.test(token.digits);
      if (digits.length > PHONE_MAX) break;
      // One token, or groups the way people write them. "10 12 14 16" and "0.5 1.25" are neither.
      const grouped = last === first || spelled || head.digits.length >= 3 || (head.digits.length === 2 && head.digits.startsWith("0") && last - first <= 2);
      const local = grouped && !years && PHONE.test(digits);
      const bare = last === first && /^1[0125]\d{8}$/.test(digits);
      const international = plus && /^[1-9]\d{8,14}$/.test(digits);
      if (local || bare || international) return { start: plus ? head.start - 1 : head.start, end: token.end };
    }
  }
  return null;
}

/* ── Emails, links and user names ──────────────────────────────────────── */

const DOT = String.raw`(?:\s*\.\s*|\s*[([]\s*(?:dot|دوت|نقطه)\s*[)\]]\s*|\s+(?:dot|دوت|نقطه)\s+)`;
const ENDING = "(?:com|net|org|co|me|io|كوم|نت)";
const MAILBOX = "(?:g ?mail|hotmail|yahoo|outlook|icloud|جيميل|جي ميل|هوتميل|ياهو|اوتلوك)";
const EMAILS = [
  /(?<![a-z0-9._%+-])[a-z0-9._%+-]{1,64}\s{0,3}@\s{0,3}[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4}/,
  new RegExp(String.raw`(?<![\p{L}\p{N}._-])[\p{L}\p{N}._-]{1,64}\s{0,3}(?:[([]\s?(?:at|ات)\s?[)\]]|\s(?:at|ات)\s)\s{0,3}[\p{L}\p{N}-]{1,63}${DOT}${ENDING}(?!\p{L})`, "u"),
  new RegExp(String.raw`(?<![\p{L}\p{N}._-])[\p{L}\p{N}._-]{1,64}\s{0,3}(?:@|\s(?:at|ات)\s)\s{0,3}${MAILBOX}(?!\p{L})`, "u"),
];

const TLDS =
  "com|net|org|info|biz|me|co|io|ai|tv|cc|gg|ly|gl|be|eg|sa|ae|kw|qa|bh|om|jo|uk|us|eu|de|fr|tr|ru|in|xyz|app|dev|store|shop|online|site|website|page|link|bio|live|pro|tech|agency|studio|design|media|club|space|top|vip";
const DOMAIN = new RegExp(String.raw`(?<![a-z0-9@._-])(?:https?:\/\/)?((?:[a-z0-9-]{1,63}\.){1,5})(${TLDS})(?![a-z0-9-])(?:[/?#][^\s]{0,300})?`, "g");
const ADDRESS = /(?:https?:\/\/|(?<![a-z0-9.-])www\.)([^\s/?#]{1,253})[^\s]{0,300}/g;
const SPELLED_DOMAIN = new RegExp(String.raw`(?<![\p{L}\p{N}-])[\p{L}\p{N}-]{2,63}(?:\s*[([]\s*(?:dot|دوت|نقطه)\s*[)\]]\s*|\s(?:dot|دوت|نقطه)\s)${ENDING}(?!\p{L})`, "u");
/** Names of tools that look like addresses. */
const NOT_LINKS = new Set(["asp.net", "vb.net", "ado.net", "socket.io", "draw.io"]);
const isTallaby = (host: string) => host === "tallaby.com" || host.endsWith(".tallaby.com");

const HANDLE = /(?<![\p{L}\p{N}._])@[a-z0-9_][a-z0-9_.]{2,30}/gu;
const APPS = /insta|telegram|whats ?app|facebook|messenger|snap|tik ?tok|twitter|discord|skype|linkedin|behance|انستا|تليجرام|تلغرام|تيليجرام|واتس|فيسبوك|فيس بوك|ماسنجر|سناب|تيك ?توك|تويتر|ديسكورد|سكايب|لينكد/;
const NEAR = 30;

const found = (match: RegExpExecArray | null): Found | null => (match ? { start: match.index, end: match.index + match[0].length } : null);

function findLink({ text, from }: Cleaned, original: string): Found | null {
  for (const match of text.matchAll(ADDRESS)) if (!isTallaby(match[1]!)) return found(match);
  for (const match of text.matchAll(DOMAIN)) {
    const [, names, ending] = match;
    const host = `${names}${ending}`.replace(/^www\./, "");
    if (isTallaby(host) || NOT_LINKS.has(host)) continue;
    // "your store.Online ads" is two sentences without a space.
    const typed = original[from[match.index + match[0].indexOf(names!) + names!.length]!]!;
    const stem = original[from[match.index]!]!;
    if (typed !== typed.toLowerCase() && stem === stem.toLowerCase() && !/^(?:com|net|org|me)$/.test(ending!)) continue;
    return found(match);
  }
  return found(SPELLED_DOMAIN.exec(text));
}

function findHandle(text: string): Found | null {
  for (const match of text.matchAll(HANDLE)) {
    const near = text.slice(Math.max(0, match.index - NEAR), match.index) + " " + text.slice(match.index + match[0].length, match.index + match[0].length + NEAR);
    if (APPS.test(near)) return found(match);
  }
  return null;
}

/* ── Bad words ─────────────────────────────────────────────────────────── */

/**
 * Whole words and phrases, so an innocent word that contains one passes. Words
 * with an everyday meaning (animals, names) are left out on purpose. Admin adds
 * more in Admin › Freelancers › Settings.
 */
const BAD_WORDS = [
  "شرموط", "شرموطة", "شراميط", "متناك", "متناكة", "منيوك", "منيوكة", "خول", "خولات", "عرص", "معرص", "معرصين", "قحبة", "قحاب", "كس", "كسمك", "كسم", "كس امك", "كس اختك", "كسختك",
  "احا", "طيز", "طيزك", "زب", "زبي", "زبر", "لبوة", "عاهرة", "عاهرات", "سكس", "بورنو", "انيك", "انيكك", "ينيك", "ينيكك", "ابن الكلب", "ابن كلب", "بنت الكلب", "بنت كلب", "ولاد الكلب", "اولاد الكلب",
  "ابن الشرموطة", "ابن القحبة", "ابن الوسخة", "ابن المتناكة", "دين امك", "يلعن ابوك", "يلعن امك", "يلعن دينك",
  "kosomak", "kosomk", "kosom", "koss omak", "kos omak", "a7a", "sharmota", "sharmoota", "sharmouta", "metnak", "metnaka", "khawal", "5awal", "3ars", "m3ars", "ibn el kalb", "ebn el kalb", "ibn el sharmota",
  "fuck", "fucks", "fucked", "fucker", "fuckers", "fucking", "motherfucker", "motherfuckers", "shit", "shitty", "bullshit", "bitch", "bitches", "asshole", "assholes", "cunt", "whore", "slut", "pussy", "dickhead", "bastard",
  "nigger", "nigga", "faggot", "porn", "porno",
];

const WORD = /[\p{L}\p{N}]+/gu;
/** "FUUUCK" is "fuck"; "adorable!!!" keeps its double letters. */
const unstretched = (word: string) => word.replace(/(\p{L})\1{2,}/gu, "$1");
const wordKey = (text: string) => [...clean(text).text.matchAll(WORD)].map((m) => unstretched(m[0])).join(" ");
const BAD = BAD_WORDS.map(wordKey);

function findWord(text: string, extra: readonly string[]): Found | null {
  const list = new Set([...BAD, ...extra.map(wordKey).filter(Boolean)]);
  const longest = Math.max(...[...list].map((entry) => entry.split(" ").length));
  const words = [...text.matchAll(WORD)].map((m) => ({ key: unstretched(m[0]), start: m.index, end: m.index + m[0].length }));
  for (let first = 0; first < words.length; first++) {
    let phrase = "";
    for (let last = first; last < Math.min(words.length, first + longest); last++) {
      phrase = phrase ? `${phrase} ${words[last]!.key}` : words[last]!.key;
      // "والشرموط" too, but not on short words: "الكس" is how some write Alex.
      const bare = phrase.replace(/^(?:[وفبك]?ال|و)/, "");
      if (list.has(phrase) || (bare.length >= 4 && list.has(bare))) return { start: words[first]!.start, end: words[last]!.end };
    }
  }
  return null;
}

/* ── The check ─────────────────────────────────────────────────────────── */

/**
 * The first problem in a text, or null. `extraWords` are Admin's own. `only`
 * leaves one half out: after a deal contact details are fine, bad words never.
 */
export function checkTalentText(original: string, extraWords: readonly string[] = [], only?: "contact" | "words"): TalentTextProblem | null {
  const cleaned = clean(original);
  const { text, from, to } = cleaned;
  if (!text.trim()) return null;
  const finders: [TalentTextKind, () => Found | null][] = [
    ["email", () => EMAILS.reduce<Found | null>((hit, pattern) => hit ?? found(pattern.exec(text)), null)],
    ["link", () => findLink(cleaned, original)],
    ["phone", () => findPhone(text)],
    ["handle", () => findHandle(text)],
    ["word", () => findWord(text, extraWords)],
  ];
  for (const [kind, find] of finders) {
    if (only && (kind === "word") !== (only === "words")) continue;
    const hit = find();
    if (hit) return { kind, match: original.slice(from[hit.start], to[hit.end - 1]).trim().slice(0, 120) };
  }
  return null;
}

/** The first field with a problem. A list is read as one text, so a number split over its items is found. */
export function checkTalentFields(fields: Record<string, string | readonly string[] | null>, extraWords: readonly string[] = []): TalentFieldProblem | null {
  for (const [field, value] of Object.entries(fields)) {
    const problem = value && checkTalentText(typeof value === "string" ? value : value.join("\n"), extraWords);
    if (problem) return { field, ...problem };
  }
  return null;
}
