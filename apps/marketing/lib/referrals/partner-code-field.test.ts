import { describe, expect, it } from "vitest";
import { readPartnerCode, type PartnerCodeState } from "@workspace/ui/lib/partner-code";

/** What the code field of both sign-ups shows and sends (F-202d). */
const read = (state: Partial<PartnerCodeState>) => readPartnerCode({ typed: null, saved: null, answers: {}, left: false, yesTo: null, ...state });
const sent = (state: Partial<PartnerCodeState>) => read(state).values;

describe("the partner code field", () => {
  it("untouched: nothing of a code is sent", () => {
    expect(read({})).toEqual({ value: "", status: "idle", canContact: false, contact: false, values: { partnerCode: undefined, contactCode: "" } });
    expect(read({ saved: "AAAAAAA" })).toMatchObject({ value: "AAAAAAA", status: "known", canContact: true, values: { partnerCode: undefined, contactCode: "" } });
    expect(sent({ saved: "AAAAAAA", yesTo: "AAAAAAA" })).toEqual({ partnerCode: undefined, contactCode: "AAAAAAA" });
  });
  it("typed: asked about when it is whole, and the box is for a code that works", () => {
    expect(read({ typed: "BBBBBBB", saved: "AAAAAAA", yesTo: "AAAAAAA" })).toMatchObject({ status: "checking", canContact: false, values: { partnerCode: "BBBBBBB", contactCode: "" } });
    expect(read({ typed: "BBBBBBB", answers: { BBBBBBB: "known" }, yesTo: "BBBBBBB" })).toMatchObject({ status: "known", contact: true, values: { partnerCode: "BBBBBBB", contactCode: "BBBBBBB" } });
    expect(read({ typed: "BBBBBBB", answers: { BBBBBBB: "unknown" }, yesTo: "BBBBBBB" })).toMatchObject({ status: "unknown", canContact: false, values: { partnerCode: "BBBBBBB", contactCode: "" } });
  });
  it("an employee's code is known, and has no box", () => {
    expect(read({ typed: "E012345", answers: { E012345: "known" }, yesTo: "E012345" })).toMatchObject({ status: "known", canContact: false, contact: false, values: { partnerCode: "E012345", contactCode: "" } });
    expect(read({ saved: "E012345" })).toMatchObject({ status: "known", canContact: false });
  });
  it("emptied: a no to the saved code, and nothing at all without one", () => {
    expect(sent({ typed: "", saved: "AAAAAAA" }).partnerCode).toBe("");
    expect(read({ typed: "" })).toMatchObject({ status: "idle", values: { partnerCode: undefined } });
  });
  it("typed and erased while the saved code couldn't be loaded: not a no to a code they never saw", () => {
    expect(sent({ typed: "", saved: null }).partnerCode).toBeUndefined();
  });
  it("half a code: no message while they type; once they leave the field, a wrong one; Enter sends what is there", () => {
    expect(read({ typed: "BBB" })).toMatchObject({ status: "idle", values: { partnerCode: "BBB" } });
    expect(read({ typed: "BBB", left: true }).status).toBe("unknown");
    expect(read({ typed: "BBBBBBBB", left: true }).status).toBe("unknown");
  });
  it("a check that failed: no message and no box, and the server still decides", () => {
    expect(read({ typed: "BBBBBBB", answers: { BBBBBBB: "unchecked" } })).toMatchObject({ status: "unchecked", canContact: false, values: { partnerCode: "BBBBBBB", contactCode: "" } });
  });
});
