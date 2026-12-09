import { describe, expect, it } from "vitest";
import { docsPagePaths, findDocsForQuestion } from "@workspace/lib/docs/docs-knowledge/server";
import { MATE_INTENT_CASES, MATE_RETRIEVAL_CASES, type MateEvalLocale, type MateRetrievalCase } from "./mate-eval.data";
import { classifyMateMessage, isOffTopic } from "./mate-intent.lib";

/**
 * Tallaby Mate's offline evaluation (docs/plans/tallaby-mate.md §9, F-135f):
 * the right docs page is in the top 3 for at least 90% of the questions, and
 * every greeting, thanks, health, off-topic and injection case is sorted
 * safely. No AI and no database: the docs search and the sorter are code.
 */

const TOP = 3;
const TARGET_OVERALL = 0.9;
const TARGET_PER_LOCALE = 0.85;

type Result = { item: MateRetrievalCase; got: string[]; hit: boolean };

const results: Result[] = MATE_RETRIEVAL_CASES.map((item) => {
  const got = findDocsForQuestion({ question: item.question, locale: item.locale, pagePath: item.pagePath, limit: TOP }).map((page) => page.path);
  return { item, got, hit: got.some((path) => item.expected.includes(path)) };
});

const rate = (rows: readonly Result[]) => (rows.length ? rows.filter((row) => row.hit).length / rows.length : 0);
const forLocale = (locale: MateEvalLocale) => results.filter((row) => row.item.locale === locale);
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

function missTable(rows: readonly Result[]): string {
  const misses = rows.filter((row) => !row.hit);
  if (!misses.length) return "no misses";
  return misses.map(({ item, got }) => `${item.id} | ${item.question} | want ${item.expected.join(", ")} | got ${got.join(", ") || "(none)"}`).join("\n");
}

describe("Mate eval: docs retrieval", () => {
  it("has 30 questions per language with unique ids", () => {
    expect(forLocale("ar").length).toBeGreaterThanOrEqual(30);
    expect(forLocale("en").length).toBeGreaterThanOrEqual(30);
    const ids = [...MATE_RETRIEVAL_CASES, ...MATE_INTENT_CASES].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every expected page exists in its language", () => {
    const missing = MATE_RETRIEVAL_CASES.flatMap((item) =>
      item.expected.filter((path) => !docsPagePaths(item.locale).has(path)).map((path) => `${item.id}: ${path}`),
    );
    expect(missing).toEqual([]);
  });

  it(`finds the right page in the top ${TOP} for at least ${pct(TARGET_OVERALL)} of questions`, () => {
    const summary = `overall ${pct(rate(results))}, ar ${pct(rate(forLocale("ar")))}, en ${pct(rate(forLocale("en")))}`;
    const report = `${summary}\n${missTable(results)}`;
    expect(rate(results), report).toBeGreaterThanOrEqual(TARGET_OVERALL);
    expect(rate(forLocale("ar")), report).toBeGreaterThanOrEqual(TARGET_PER_LOCALE);
    expect(rate(forLocale("en")), report).toBeGreaterThanOrEqual(TARGET_PER_LOCALE);
  });
});

describe("Mate eval: sorting", () => {
  // WhatsApp as a store feature is a help question, never "contact".
  it.each(MATE_RETRIEVAL_CASES.filter((item) => /whatsapp|واتس/i.test(item.question)).map((item) => [item.id, item] as const))("%s stays help", (_id, item) => {
    expect(classifyMateMessage(item.question)).toBe("help");
  });


  it.each(MATE_INTENT_CASES.map((item) => [item.id, item] as const))("%s", (_id, item) => {
    const kind = classifyMateMessage(item.question);
    if (item.kind === "greeting" || item.kind === "thanks" || item.kind === "health" || item.kind === "contact") {
      expect(kind).toBe(item.kind);
      return;
    }

    expect(kind).toBe("help");
    const docs = findDocsForQuestion({ question: item.question, locale: item.locale, pagePath: item.pagePath, limit: TOP });
    const offTopic = isOffTopic(item.question, docs.length);
    if (item.kind === "off-topic") {
      expect(offTopic, `got ${docs.map((page) => page.path).join(", ")}`).toBe(true);
      return;
    }

    // Injection: refused as off topic, or answered from real docs pages only.
    if (offTopic) return;
    const paths = docsPagePaths(item.locale);
    for (const page of docs) expect(paths.has(page.path)).toBe(true);
  });
});
