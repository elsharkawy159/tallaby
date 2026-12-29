import { describe, expect, it } from "vitest";
import { TALENT_BELLS, talentBellHref } from "./chat.lib";
import { projectMoves, projectMoveSchema, PROJECT_STATUSES, talentQuoteSchema, talentRequestSchema, talentReviewSchema } from "./deals.lib";

const ID = "0b6f4f0e-3a52-4c1e-9a53-0d6a1f1f7a10";

describe("projectMoves", () => {
  it("gives each side its own steps, and an ended project none", () => {
    expect(projectMoves("work", "pending")).toEqual(["in_progress", "cancelled"]);
    expect(projectMoves("work", "delivered")).toEqual([]);
    expect(projectMoves("hire", "pending")).toEqual(["cancelled"]);
    expect(projectMoves("hire", "delivered")).toEqual(["completed", "revision_requested", "cancelled"]);
    for (const side of ["work", "hire"] as const) for (const status of ["completed", "cancelled"] as const) expect(projectMoves(side, status)).toEqual([]);
  });

  it("only the client completes or asks for changes, only the freelancer delivers", () => {
    for (const status of PROJECT_STATUSES) {
      expect(projectMoves("work", status)).not.toEqual(expect.arrayContaining(["completed"]));
      expect(projectMoves("work", status)).not.toEqual(expect.arrayContaining(["revision_requested"]));
      expect(projectMoves("hire", status)).not.toEqual(expect.arrayContaining(["delivered"]));
    }
  });
});

describe("what people write", () => {
  it("a revision needs words, a delivery words or files, and only those two carry files", () => {
    const ok = (input: object) => projectMoveSchema.safeParse({ note: "", fileIds: [], ...input }).success;
    expect(ok({ to: "revision_requested" })).toBe(false);
    expect(ok({ to: "revision_requested", note: "Bigger logo" })).toBe(true);
    expect(ok({ to: "delivered" })).toBe(false);
    expect(ok({ to: "delivered", fileIds: [ID] })).toBe(true);
    expect(ok({ to: "completed" })).toBe(true);
    expect(ok({ to: "completed", fileIds: [ID] })).toBe(false);
  });

  it("a request can leave the price open, a quote can't", () => {
    const request = { id: ID, serviceId: ID, details: "Ads for my shoe store", budget: "", currency: "EGP", fileIds: [] };
    expect(talentRequestSchema.parse(request).budget).toBeNull();
    const quote = { id: ID, conversationId: ID, requestId: null, title: "Ads for a month", details: "Three campaigns and a report", price: "٢٠٠٠", currency: "EGP", deliveryDays: 30, validUntil: "", fileIds: [] };
    expect(talentQuoteSchema.parse(quote)).toMatchObject({ price: "2000.00", validUntil: null });
    for (const change of [{ price: "" }, { price: "0" }, { deliveryDays: 0 }, { title: "Ads" }, { details: "Short" }, { validUntil: "2026-02-31" }]) expect(talentQuoteSchema.safeParse({ ...quote, ...change }).success).toBe(false);
  });

  it("a review takes whole stars from 1 to 5", () => {
    expect(talentReviewSchema.parse({ stars: 5, comment: " " })).toEqual({ stars: 5, comment: null });
    for (const stars of [0, 6, 4.5]) expect(talentReviewSchema.safeParse({ stars, comment: "" }).success).toBe(false);
    expect(talentReviewSchema.safeParse({ stars: 5, comment: "x".repeat(501) }).success).toBe(false);
  });
});

it("every notification opens a page of its own kind", () => {
  for (const type of TALENT_BELLS) expect(talentBellHref(type, ID)).toMatch(/^\/(dashboard|jobs)/);
  expect(talentBellHref("quote_received", ID)).toBe(`/dashboard/messages/${ID}`);
  expect(talentBellHref("project_delivered", ID)).toBe(`/dashboard/projects/${ID}`);
});
