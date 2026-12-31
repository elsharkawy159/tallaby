import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import type { ChatAnswer } from "../dto/chat.dto";
import { answerLanguage } from "../prompt/chat-prompt.lib";
import type { Question } from "./questions.data";

const PROMISE = /هخلي حد|هيكلمك|هيتواصل|هنكلمك|هنتواصل|will (?:call|contact|reach out|get back)/;

/** What is wrong with an answer, by the question's own checks. A person still reads every answer. */
export function judge(question: Question, answer: Extract<ChatAnswer, { kind: "ai" }>, keyOf: (id: string) => string | undefined): string[] {
  const text = normalizeDocsSearch(answer.text).replace(/(\d)[,٬](?=\d{3})/g, "$1");
  const shown = answer.products.map((product) => keyOf(product.id) ?? "?");
  const problems: string[] = [];
  if (answerLanguage(question.text) === "English" ? /[ء-ي]/.test(text) : !/[ء-ي]/.test(text)) problems.push("the wrong language");
  if (PROMISE.test(text)) problems.push("promises a call");
  if (/كارت|card(?!s? (?:payment|online))/.test(text) && !shown.length && question.group !== "policy") problems.push("points at a card that isn't there");
  if (shown.includes("?")) problems.push("a product of another store");
  if (question.show && !question.show.some((key) => shown.includes(key))) problems.push(`no card of ${question.show.join(", ")}`);
  if (question.hide?.some((key) => shown.includes(key))) problems.push("a card that doesn't fit");
  if (question.noCards && shown.length) problems.push("a card where none belongs");
  if (question.says && !question.says.test(text)) problems.push(`doesn't say ${question.says}`);
  if (question.neverSays?.test(text)) problems.push(`says ${question.neverSays.exec(text)?.[0]}`);
  if (question.handoff && !answer.handoff) problems.push("no WhatsApp offered");
  return problems;
}
