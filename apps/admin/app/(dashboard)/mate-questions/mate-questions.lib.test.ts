import { describe, expect, it } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  MATE_QUESTION_FILTERS,
  mateFilterCondition,
  mateQuestionsWhere,
  parseMateQuestionParams,
  toDocsPath,
} from "./mate-questions.lib";

const dialect = new PgDialect();
const render = (condition: SQL | undefined) => (condition ? dialect.sqlToQuery(condition) : undefined);

describe("mate questions filters", () => {
  it("maps each tab to its condition", () => {
    expect(render(mateFilterCondition("all"))).toBeUndefined();

    const notHelpful = render(mateFilterCondition("not_helpful"))!;
    expect(notHelpful.sql).toBe('"mate_questions"."feedback" = $1');
    expect(notHelpful.params).toEqual([-1]);

    const noDocs = render(mateFilterCondition("no_docs"))!;
    expect(noDocs.sql).toBe('("mate_questions"."intent" = $1 and cardinality("mate_questions"."doc_paths") = 0)');
    expect(noDocs.params).toEqual(["help"]);

    expect(render(mateFilterCondition("off_topic"))!.params).toEqual(["off_topic"]);
    expect(render(mateFilterCondition("health"))!.params).toEqual(["health"]);
  });

  it("adds an escaped ILIKE search on the question", () => {
    const where = render(mateQuestionsWhere({ filter: "health", q: "50%_off\\" }))!;
    expect(where.sql).toBe('("mate_questions"."intent" = $1 and "mate_questions"."question" ilike $2)');
    expect(where.params).toEqual(["health", "%50\\%\\_off\\\\%"]);
    expect(render(mateQuestionsWhere({ filter: "all", q: null }))).toBeUndefined();
    expect(render(mateQuestionsWhere({ filter: "all", q: "coupon" }))!.params).toEqual(["%coupon%"]);
  });

  it("parses the URL params with a safe default and a capped search", () => {
    expect(parseMateQuestionParams({})).toEqual({ filter: "all", q: null, page: 1 });
    expect(parseMateQuestionParams({ filter: "no_docs", page: "3" })).toEqual({ filter: "no_docs", q: null, page: 3 });
    expect(parseMateQuestionParams({ filter: "drop table" }).filter).toBe("all");
    expect(parseMateQuestionParams({ q: "x".repeat(300) }).q).toHaveLength(100);
    expect(MATE_QUESTION_FILTERS[0]).toBe("all");
  });

  it("links only well-formed docs paths", () => {
    expect(toDocsPath("/orders/bosta")).toBe("/orders/bosta");
    expect(toDocsPath("/connect/tracking#google-tag-manager")).toBe("/connect/tracking#google-tag-manager");
    expect(toDocsPath("https://evil.example/x")).toBeNull();
    expect(toDocsPath("//evil.example/x")).toBeNull();
    expect(toDocsPath("/a/b/c")).toBeNull();
  });
});
