import { describe, expect, it } from "vitest";
import { HAND_STATUSES, LEAD_STATUSES, type LeadStatus } from "@workspace/lib/sales/leads";
import { boardState, mayMove, nextStatus, reduceBoard, type BoardAction, type BoardData, type LeadCard } from "./board.lib";

const card = (id: string, status: LeadStatus = "new", more: Partial<LeadCard> = {}): LeadCard => ({ id, status, businessName: id, contactName: null, nextFollowUp: null, merchant: null, forgotten: false, mine: true, owner: null, ...more });
/** A board with these cards; `totals` where there are more than are shown. */
const data = (cards: LeadCard[], totals: Partial<Record<LeadStatus, number>> = {}) =>
  Object.fromEntries(LEAD_STATUSES.map((status) => { const own = cards.filter((one) => one.status === status); return [status, { cards: own, total: totals[status] ?? own.length }]; })) as BoardData;
const after = (start: BoardData, ...actions: BoardAction[]) => actions.reduce(reduceBoard, boardState(start)).board;
const shown = (board: BoardData) => Object.fromEntries(LEAD_STATUSES.filter((status) => board[status].total || board[status].cards.length).map((status) => [status, [board[status].cards.map(({ id }) => id).join(" "), board[status].total]]));
const three = data([card("a"), card("b"), card("c"), card("x", "contacted")]);

describe("a move on the board of leads", () => {
  it("is shown at once, counted in both columns, and stays when it is saved", () => {
    const moved = { contacted: ["b x", 2], new: ["a c", 2] };
    expect(shown(after(three, { type: "move", id: "b", to: "contacted" }))).toEqual(moved);
    const done = after(three, { type: "move", id: "b", to: "contacted" }, { type: "saved", id: "b" });
    expect(shown(done)).toEqual(moved);
    expect(done.contacted.cards[0]!.status).toBe("contacted");
  });

  it("refused or failed: the card is back at its own place, whatever came in between", () => {
    const move = { type: "move", id: "b", to: "contacted" } as const;
    expect(shown(after(three, move, { type: "refused", id: "b" }))).toEqual(shown(three));
    expect(shown(after(three, move, { type: "refused", id: "b", now: card("b") }))).toEqual(shown(three));
    expect(shown(after(three, move, { type: "fresh", data: structuredClone(three) }, { type: "refused", id: "b" }))).toEqual(shown(three));
    expect(shown(after(three, move, { type: "refused", id: "b" }, { type: "fresh", data: three }))).toEqual(shown(three));
  });

  it("somebody moved it first: it goes where it is saved now, or away when it is theirs no more", () => {
    const move = { type: "move", id: "b", to: "contacted" } as const;
    expect(shown(after(three, move, { type: "refused", id: "b", now: card("b", "interested") }))).toEqual({ new: ["a c", 2], contacted: ["x", 1], interested: ["b", 1] });
    expect(shown(after(three, move, { type: "refused", id: "b", now: null }))).toEqual({ new: ["a c", 2], contacted: ["x", 1] });
  });

  it("nothing goes into or out of a status of the system", () => {
    const board = data([card("a"), card("s", "invited"), card("r", "registered"), card("p", "paid")]);
    for (const to of ["invited", "registered", "paid"] as const) expect(after(board, { type: "move", id: "a", to })).toEqual(board);
    for (const id of ["s", "r", "p"]) for (const to of HAND_STATUSES) expect(after(board, { type: "move", id, to })).toEqual(board);
    expect([card("a"), card("s", "invited"), card("f", "new", { forgotten: true })].map(mayMove)).toEqual([true, false, false]);
    expect(after(board, { type: "move", id: "a", to: "new" }), "dropped where it was").toEqual(board);
    expect(after(board, { type: "move", id: "nobody", to: "contacted" })).toEqual(board);
  });

  it("one that isn't saved yet can't be moved again", () => {
    expect(shown(after(three, { type: "move", id: "b", to: "contacted" }, { type: "move", id: "b", to: "interested" }, { type: "refused", id: "b" }))).toEqual(shown(three));
  });

  it("looked up after a lost connection: still there, it keeps its place; saved after all, it goes there", () => {
    const lost = [{ type: "move", id: "b", to: "contacted" }, { type: "refused", id: "b" }] as const;
    expect(shown(after(three, ...lost, { type: "refused", id: "b", now: card("b") }))).toEqual(shown(three));
    expect(shown(after(three, ...lost, { type: "refused", id: "b", now: card("b", "contacted") }))).toEqual({ new: ["a c", 2], contacted: ["b x", 2] });
  });

  it("the page comes again while another card is on its way: that one stays where it was put", () => {
    const state = after(three, { type: "move", id: "a", to: "contacted" }, { type: "move", id: "b", to: "interested" }, { type: "saved", id: "a" }, { type: "fresh", data: data([card("a", "contacted"), card("b"), card("c"), card("x", "contacted")]) });
    expect(shown(state)).toEqual({ new: ["c", 1], contacted: ["a x", 2], interested: ["b", 1] });
  });
});

describe("show more", () => {
  const many = data([card("a"), card("b")], { new: 4 });
  const more: BoardAction = { type: "more", status: "new", column: { cards: [card("b"), card("c")], total: 4 } };

  it("adds the next ones, none twice", () => {
    expect(shown(after(many, more))).toEqual({ new: ["a b c", 4] });
    const moved = after(many, { type: "move", id: "a", to: "contacted" }, { type: "more", status: "new", column: { cards: [card("a"), card("c")], total: 4 } });
    expect(shown(moved), "one that is on its way isn't shown in two columns").toMatchObject({ new: ["b c", 3], contacted: ["a", 1] });
  });

  it("what was added stays when the page comes again, but never more than there are, nor one that is elsewhere now", () => {
    expect(shown(after(many, more, { type: "fresh", data: many }))).toEqual({ new: ["a b c", 4] });
    expect(shown(after(many, more, { type: "fresh", data: data([card("a"), card("b")]) }))).toEqual({ new: ["a b", 2] });
    expect(shown(after(many, more, { type: "fresh", data: data([card("a"), card("b"), card("c", "interested")], { new: 3 }) }))).toEqual({ new: ["a b", 3], interested: ["c", 1] });
  });
});

it("arrow keys follow what is seen: in Arabic the next status is on the left", () => {
  expect([nextStatus("new", "ArrowRight", false), nextStatus("new", "ArrowLeft", true)]).toEqual(["contacted", "contacted"]);
  expect([nextStatus("contacted", "ArrowLeft", false), nextStatus("contacted", "ArrowRight", true)]).toEqual(["new", "new"]);
  expect([nextStatus("new", "ArrowLeft", false), nextStatus("new", "ArrowRight", true), nextStatus("not_interested", "ArrowRight", false)], "at the ends, and never into the system's").toEqual([null, null, null]);
  expect([nextStatus("new", "ArrowDown", true), nextStatus("contacted", "ArrowUp", false), nextStatus("new", "KeyA", false)]).toEqual(["contacted", "new", null]);
});
