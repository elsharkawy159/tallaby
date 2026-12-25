/**
 * The greeting at the start of an AI reply ("أهلاً بك!", "Hi there,"), taken
 * off by code (docs/ai.md rule 1): the prompts ask for none, but a small model
 * still opens every message with one, and a greeting left in the recent chat
 * teaches it to repeat it. Pure, no imports: safe in the browser.
 */

/** A greeting is short: past this many characters the text is the answer itself. */
const MAX_GREETING = 40;
const END = /[!.,،؛…\n]|[-–—](?=\s)/;
/** What may sit between a greeting and the answer: its punctuation, spaces and emoji. */
const TAIL = /^(?:[\s!.,،؛…\-–—]|\p{Extended_Pictographic}|️|‍|[\u{1F3FB}-\u{1F3FF}])+/u;

const AR_START = ["اهلا", "اهلين", "هلا", "مرحبا", "السلام", "وعليكم", "صباح", "مساء", "يا"];
const EN_START = ["hi", "hello", "hey", "welcome", "greetings", "good"];
const AR_GREETING =
  /^(?:يا )?(?:اهلا|اهلين|هلا|مرحبا|(?:و ?عليكم )?السلام(?: عليكم)?|صباح الخير|مساء الخير)(?: (?:و ?سهلا|و ?مرحبا|بك|بيك|بكم|بيكم|بكي|بيكي|فيك|بحضرتك|حضرتك|يا فندم|يا صديقي|يا غالي|مره اخري|تاني|من جديد|و ?رحمه الله|و ?بركاته|في متجرك|في طلبي))*$/;
const EN_GREETING = /^(?:(?:hi|hello|hey)(?: [\p{L}'-]+)?|welcome(?: back)?(?: to (?:tallaby|your store))?|greetings|good (?:morning|afternoon|evening))$/u;

const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\p{Extended_Pictographic}|️/gu, "")
    .replace(/\s+/g, " ")
    .trim();

const isGreeting = (text: string) => AR_GREETING.test(text) || EN_GREETING.test(text);

/** Whether a text with no end yet may still turn out to be a greeting. */
function maybeGreeting(text: string): boolean {
  if (text.length > MAX_GREETING) return false;
  const folded = fold(text);
  if (!folded) return true;
  const [first = "", ...rest] = folded.split(" ");
  const starts = [...AR_START, ...EN_START];
  return rest.length ? starts.includes(first) : starts.some((s) => s.startsWith(first));
}

/**
 * `text` without the greeting it opens with. A text that is only a greeting is
 * kept as it is. `partial`: the text is still being written, so "" is returned
 * while it may still be a greeting; a longer partial never takes back what a
 * shorter one gave.
 */
export function stripReplyGreeting(text: string, options: { partial?: boolean } = {}): string {
  let rest = text.replace(/^\s+/, "");
  // "أهلاً! مرحباً بك!": two or three in a row.
  for (let i = 0; i < 3; i += 1) {
    const end = END.exec(rest);
    if (!end || end.index > MAX_GREETING) return options.partial && !end && maybeGreeting(rest) ? "" : rest;
    if (!isGreeting(fold(rest.slice(0, end.index)))) return rest;
    const after = rest.slice(end.index).replace(TAIL, "");
    if (!after) return options.partial ? "" : i === 0 ? text : rest;
    rest = after;
  }
  return rest;
}
