import { describe, expect, it } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { aiMessagesWhere, parseAiMessageParams, readableResponse } from "./ai-messages.lib";

const dialect = new PgDialect();
const render = (condition: SQL | undefined) => (condition ? dialect.sqlToQuery(condition) : undefined);
const all = { filter: "all", feature: null, q: null } as const;

describe("AI messages filters", () => {
  it("maps each tab to its condition", () => {
    expect(render(aiMessagesWhere(all))).toBeUndefined();
    expect(render(aiMessagesWhere({ ...all, filter: "disliked" }))!.params).toEqual([-1]);
    expect(render(aiMessagesWhere({ ...all, filter: "liked" }))!.params).toEqual([1]);
    expect(render(aiMessagesWhere({ ...all, filter: "failed" }))!.params).toEqual(["error"]);
  });

  it("searches both texts, escaped, with the tab and the tool", () => {
    const where = render(aiMessagesWhere({ filter: "disliked", feature: "edit_with_ai", q: "50%" }))!;
    expect(where.sql).toBe(
      '("ai_messages"."feedback" = $1 and "ai_messages"."feature" = $2 and ("ai_messages"."request" ilike $3 or "ai_messages"."response" ilike $4))',
    );
    expect(where.params).toEqual([-1, "edit_with_ai", "%50\\%%", "%50\\%%"]);
  });

  it("parses the URL params with safe defaults", () => {
    expect(parseAiMessageParams({})).toEqual({ filter: "all", feature: null, q: null, page: 1 });
    expect(parseAiMessageParams({ filter: "liked", feature: "product_autofill", page: "2" })).toEqual({ filter: "liked", feature: "product_autofill", q: null, page: 2 });
    expect(parseAiMessageParams({ filter: "x", feature: "toString" })).toMatchObject({ filter: "all", feature: null });
  });
});

describe("readableResponse", () => {
  it("indents whole JSON and leaves the rest as saved", () => {
    expect(readableResponse('{"a":1}')).toEqual({ text: '{\n  "a": 1\n}', json: true });
    expect(readableResponse('{"a":')).toEqual({ text: '{"a":', json: true });
    expect(readableResponse("Done.")).toEqual({ text: "Done.", json: false });
  });
});
