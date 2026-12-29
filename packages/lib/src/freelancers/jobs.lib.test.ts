import { describe, expect, it } from "vitest";
import { addDays, jobBudget, jobMoves, talentJobSchema, talentProposalSchema, talentToday, type TalentJobInput, type TalentProposalInput } from "./jobs.lib";

const job = (change: Partial<TalentJobInput> = {}): TalentJobInput => ({
  title: "Product photos for a perfume store",
  category: "product_photos",
  description: "Ten products on a white background, delivered as files ready for the store.",
  skills: ["Photos", "photos", " Lighting "],
  budgetType: "fixed",
  budgetMin: "١٬٥٠٠",
  budgetMax: "900",
  currency: "EGP",
  durationDays: 7,
  experience: "any",
  workPlace: "remote",
  city: "Cairo",
  applyUntil: "2026-12-31",
  whatsapp: null,
  storeId: null,
  ...change,
});
const offer = (change: Partial<TalentProposalInput> = {}): TalentProposalInput => ({ letter: "I shot products for three stores and can start this week.", price: "1500", currency: "EGP", deliveryDays: 5, milestones: [], validUntil: null, ...change });
const wrong = (input: TalentJobInput) => talentJobSchema.safeParse(input).error?.issues.map(({ path }) => path[0]) ?? [];

describe("a job", () => {
  it("keeps only what its budget and place use", () => {
    expect(talentJobSchema.parse(job())).toMatchObject({ budgetMin: "1500.00", budgetMax: null, city: "", skills: ["Photos", "Lighting"] });
    expect(talentJobSchema.parse(job({ budgetType: "open" }))).toMatchObject({ budgetMin: null, budgetMax: null });
  });

  it("refuses a missing amount, an upside-down range, a place without a city and a day that doesn't exist", () => {
    expect(wrong(job({ budgetMin: "" }))).toEqual(["budgetMin"]);
    expect(wrong(job({ budgetType: "range" }))).toEqual(["budgetMax"]);
    expect(wrong(job({ budgetType: "range", budgetMax: "2000" }))).toEqual([]);
    expect(wrong(job({ workPlace: "on_site", city: "" }))).toEqual(["city"]);
    expect(wrong(job({ applyUntil: "2026-02-31" }))).toEqual(["applyUntil"]);
  });

  it("takes a WhatsApp number only when it is one", () => {
    expect(talentJobSchema.parse(job({ whatsapp: "010 1234 5678" })).whatsapp).toBe("+201012345678");
    expect(wrong(job({ whatsapp: "12345" }))).toEqual(["whatsapp"]);
  });

  it("starts work only through an accepted proposal, and an ended one stays ended", () => {
    for (const status of ["draft", "needs_changes", "in_review", "open", "paused"] as const) expect(jobMoves(status)).not.toContain("in_progress");
    for (const status of ["in_progress", "completed", "closed", "cancelled", "removed"] as const) expect(jobMoves(status)).toEqual([]);
    expect(jobMoves("in_review")).not.toContain("open");
  });

  it("writes the budget", () => {
    const base = { budgetMin: "1000.00", budgetMax: "2500.50", currency: "EGP" } as const;
    expect(jobBudget({ ...base, budgetType: "range" }, "ar")).toBe("1,000 - 2,500.5 جنيه");
    expect(jobBudget({ ...base, budgetType: "fixed", budgetMax: null }, "en")).toBe("1,000 EGP");
    expect(jobBudget({ ...base, budgetType: "open", budgetMin: null, budgetMax: null }, "en")).toBeNull();
  });
});

describe("a proposal", () => {
  it("needs a price and a time", () => {
    expect(talentProposalSchema.safeParse(offer()).success).toBe(true);
    expect(talentProposalSchema.safeParse(offer({ price: "" })).success).toBe(false);
    expect(talentProposalSchema.safeParse(offer({ deliveryDays: 0 })).success).toBe(false);
    expect(talentProposalSchema.parse(offer({ validUntil: "" })).validUntil).toBeNull();
  });

  it("has steps that add up to the price, to the piastre", () => {
    const steps = (...amounts: string[]) => amounts.map((amount, index) => ({ title: `Step ${index + 1}`, amount }));
    expect(talentProposalSchema.safeParse(offer({ price: "0.3", milestones: steps("0.1", "0.2") })).success).toBe(true);
    expect(talentProposalSchema.safeParse(offer({ milestones: steps("1000", "499.99") })).error?.issues[0]?.path).toEqual(["milestones"]);
  });
});

describe("days", () => {
  it("are Cairo's", () => {
    expect(talentToday(new Date("2026-12-29T22:30:00Z"))).toBe("2026-12-30");
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
});
