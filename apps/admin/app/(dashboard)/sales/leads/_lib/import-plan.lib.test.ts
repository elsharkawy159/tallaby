import { describe, expect, it } from "vitest";
import { COUNTRY_LABELS, LEAD_ERRORS, reasonOf } from "../../_lib/leads.copy";
import { PHONE_COUNTRIES, type ImportRow, type RowResult } from "@workspace/lib/sales/leads";
import { isMapped, isTwice, joinChecks, leadRows, refusedRows, rowsToSend, sendBatches, unreadContacts } from "./import-plan.lib";

const row = (number: number, cells: ImportRow["cells"]): ImportRow => ({ row: number, cells: { businessName: "Shop", ...cells } });

describe("what goes to the server", () => {
  it("is every row below the header, with its number in the file and only the chosen columns", () => {
    const rows = [{ row: 1, cells: ["Title"] }, { row: 3, cells: ["Name", "Secret", "Phone"] }, { row: 4, cells: ["Hoda", "x", "010"] }, { row: 9, cells: ["", "y"] }];
    expect(rowsToSend(leadRows(rows, 1), { businessName: 0, phone: 2 })).toEqual([{ row: 4, cells: { businessName: "Hoda", phone: "010" } }, { row: 9, cells: {} }]);
    expect(leadRows(rows, null)).toHaveLength(4);
  });
  it("needs a name and a phone or email, each from its own column", () => {
    expect([isMapped({ contactName: 0, email: 1 }), isMapped({ businessName: 0 }), isMapped({ phone: 0 }), isTwice({ phone: 1, email: 1 }), isTwice({ phone: 1, email: 2 })]).toEqual([true, false, false, true, false]);
  });
});

describe("the check of the whole file", () => {
  it("finds duplicates across batches, by the one that really comes in", () => {
    const rows = [row(2, { phone: "01012345678" }), row(3, { phone: "1012345678", email: "a@b.test" }), row(4, { email: "a@b.test" }), row(5, { phone: "16789" })];
    const wrong = [{ field: "phone" as const, reason: "unreadable" as const }];
    // 2 in the first batch; 3 to 5 in the second, which doesn't know of 2.
    const results: RowResult[] = [{ row: 2, result: "new" }, { row: 3, result: "new" }, { row: 4, result: "duplicate_in_file", sameAs: 3 }, { row: 5, result: "wrong", wrong }];
    const joined = joinChecks(rows, results, "20");
    expect(joined.map(({ result, sameAs }) => [result, sameAs])).toEqual([["new", undefined], ["duplicate_in_file", 2], ["new", undefined], ["wrong", undefined]]);
    expect(unreadContacts(rows, joined)).toEqual([{ row: 5, label: "Phone", value: "16789" }]);
  });
});

it("the refused rows keep their own columns, with the reason", () => {
  const rows = [{ row: 2, cells: ["Hoda", "010"] }, { row: 3, cells: ["Mona", "=1", "extra"] }];
  const results: RowResult[] = [{ row: 2, result: "new" }, { row: 3, result: "wrong", wrong: [{ field: "phone", reason: "unreadable" }] }];
  expect(refusedRows(["Name", "Phone"], rows, results)).toEqual({ header: ["Name", "Phone", "", "Row in your file", "Why it was refused"], rows: [["Mona", "=1", "extra", "3", "Phone can't be read"]] });
});

describe("sending", () => {
  const batches = [[row(2, {})], [row(3, {})], [row(4, {})]];
  type Answer = { ok: true; at: number } | { ok: false; error: string };
  const run = async (answers: (Answer | Error)[], { stopAfter = Infinity, from = 0 } = {}) => {
    const sent: number[] = [];
    const waits: number[] = [];
    const saved: number[] = [];
    const end = await sendBatches<Answer>({
      batches, from,
      send: async (batch) => {
        sent.push(batch);
        const answer = answers.shift() ?? { ok: true, at: batch };
        if (answer instanceof Error) throw answer;
        return answer;
      },
      onAnswer: (batch) => saved.push(batch),
      isStopped: () => saved.length >= stopAfter,
      wait: async (ms) => waits.push(ms),
    });
    return { end, sent, waits, saved };
  };
  it("sends a batch again when it didn't answer, with the same number", async () => {
    expect(await run([{ ok: true, at: 0 }, new Error("offline"), { ok: false, error: "busy" }])).toEqual({ end: { next: 3 }, sent: [0, 1, 1, 1, 2], waits: [1000, 4000], saved: [0, 1, 2] });
  });
  it("gives up after three, and goes on from there", async () => {
    const offline = () => new Error("offline");
    expect(await run([offline(), offline(), offline()])).toMatchObject({ end: { next: 0, refusal: { error: "failed" } }, sent: [0, 0, 0] });
    expect(await run([], { from: 2 })).toMatchObject({ end: { next: 3 }, sent: [2] });
  });
  it("doesn't repeat what would be refused again, and stops between batches", async () => {
    expect(await run([{ ok: false, error: "assignee_invalid" }])).toMatchObject({ end: { next: 0, refusal: { error: "assignee_invalid" } }, sent: [0] });
    expect(await run([], { stopAfter: 1 })).toMatchObject({ end: { next: 1, stopped: true }, saved: [0] });
  });
});

describe("the texts", () => {
  it("name every country, and every reason", () => {
    for (const code of PHONE_COUNTRIES) expect(COUNTRY_LABELS[code]).toContain(`(+${code})`);
    expect(reasonOf({ result: "wrong", wrong: [{ field: "businessName", reason: "missing" }, { field: "phone", reason: "missing" }] })).toBe("No name. No phone or email");
    expect(reasonOf({ result: "duplicate_in_file", sameAs: 7 })).toBe("Same phone or email as row 7");
    // The store may have another email by now.
    expect(reasonOf({ result: "is_merchant" })).toBe("A store on Tallaby was opened with this email, or uses it now");
  });
  it("never use a dash as punctuation or an exclamation mark", () => {
    for (const text of Object.values(LEAD_ERRORS)) expect(text).not.toMatch(/—|!/);
  });
});
