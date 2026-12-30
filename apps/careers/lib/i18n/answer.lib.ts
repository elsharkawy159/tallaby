import { OTHER_OPTION, say, type Answer, type Question } from "@workspace/lib/careers";
import { formatDate, formatNumber } from "./format.lib";

/** The words an answer needs in one language. */
export type AnswerWords = { yes: string; no: string; other: string; comma: string };

/** An answer as text, or null when there is none (or it is a file, which the page shows as a link). */
export function answerText(question: Pick<Question, "type" | "options">, answer: Answer | null | undefined, words: AnswerWords, locale: string): string | null {
  if (!answer) return null;
  if (answer.options)
    return answer.options.map((id) => (id === OTHER_OPTION ? (answer.text ? `${words.other}: ${answer.text}` : words.other) : say(question.options.find((option) => option.id === id)?.label ?? { ar: "—", en: "—" }, locale))).join(words.comma);
  if (answer.yes !== undefined) return answer.yes ? words.yes : words.no;
  if (answer.number !== undefined) return formatNumber(answer.number, locale);
  if (answer.date !== undefined) return formatDate(`${answer.date}T12:00:00Z`, locale);
  return answer.text ?? null;
}
