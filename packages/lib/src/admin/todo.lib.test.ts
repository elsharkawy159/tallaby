import { describe, expect, it } from "vitest";
import { mergeTodo, todoTotal, type TodoItem, type TodoType } from "./todo.lib";

const item = (type: TodoType, id: string, since: string | null): TodoItem => ({
  type,
  id,
  since,
  sellerId: null,
  sellerName: null,
  storeId: null,
  storeName: null,
  subdomain: null,
  data: {},
});
const ids = (items: TodoItem[]) => items.map((row) => row.id);

describe("mergeTodo", () => {
  const topUps = [item("top_up", "t1", "2026-12-01T10:00:00.000Z"), item("top_up", "t2", "2026-12-03T10:00:00.000Z")];
  const domains = [item("domain", "d1", null), item("domain", "d2", "2026-12-02T10:00:00.000Z")];

  it("puts the oldest first, whatever its type, and an unknown start before all", () => {
    expect(ids(mergeTodo([topUps, domains]))).toEqual(["d1", "t1", "d2", "t2"]);
  });

  it("keeps the sources' order on a tie", () => {
    const at = "2026-12-01T10:00:00.000Z";
    expect(ids(mergeTodo([[item("top_up", "b", at), item("top_up", "a", at)], [item("domain", "c", at)]]))).toEqual(["b", "a", "c"]);
    expect(ids(mergeTodo([[item("top_up", "b", null)], [item("domain", "a", null)]]))).toEqual(["b", "a"]);
  });

  it("pages never repeat or skip a row: a longer read starts with the shorter one", () => {
    const rows = (type: TodoType, step: number) =>
      Array.from({ length: 30 }, (_, i) => item(type, `${type}${i}`, new Date(Date.UTC(2026, 11, 1, 0, i * step)).toISOString()));
    const sources = [rows("top_up", 7), rows("domain", 3), rows("product", 5)];
    const read = (limit: number) => ids(mergeTodo(sources.map((source) => source.slice(0, limit)))).slice(0, limit);
    expect(read(20).slice(0, 10)).toEqual(read(10));
    expect(read(30).slice(0, 20)).toEqual(read(20));
  });
});

describe("todoTotal", () => {
  it("adds the counts it has: a failed or hidden one adds nothing", () => {
    const counts = { top_up: 3, domain: null, product: 2 };
    expect(todoTotal(counts)).toBe(5);
    expect(todoTotal(counts, ["top_up", "seller"])).toBe(3);
    expect(todoTotal({})).toBe(0);
  });
});
