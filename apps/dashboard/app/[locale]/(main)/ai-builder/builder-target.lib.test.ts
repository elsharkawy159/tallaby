import { describe, expect, it } from "vitest";
import { parseBuilderState } from "./builder.dto";
import { applyIntakeReading, cleanIntakeReading, intakeWithoutModel } from "./builder-intake.lib";
import { isAutoSubdomain } from "./builder.lib";
import { pickBuildTarget, signupName, type TargetStore } from "./builder-target.lib";

const store = (id: string, patch: Partial<TargetStore> = {}): TargetStore => ({ id, status: "active", neverPublished: true, ...patch });

describe("the store a dashboard build fills", () => {
  it("a Free seller's own new store, not a second one the plan refuses", () => {
    expect(pickBuildTarget([store("a")], 1, null)).toEqual({ ok: true, storeId: "a" });
  });

  it("a new store while the plan has room", () => {
    expect(pickBuildTarget([store("a")], 5, null)).toEqual({ ok: true, storeId: null });
    expect(pickBuildTarget([], 1, null)).toEqual({ ok: true, storeId: null });
  });

  it("the store the seller started from, whatever the room", () => {
    expect(pickBuildTarget([store("a"), store("b")], 5, "b")).toEqual({ ok: true, storeId: "b" });
  });

  it("never a published, archived or foreign store", () => {
    expect(pickBuildTarget([store("a", { neverPublished: false })], 1, "a")).toEqual({ ok: false, error: "storePublished" });
    expect(pickBuildTarget([store("a", { status: "archived" })], 1, "a")).toEqual({ ok: false, error: "storePublished" });
    expect(pickBuildTarget([store("a")], 1, "someone-elses")).toEqual({ ok: false, error: "badInput" });
    expect(pickBuildTarget([store("a", { neverPublished: false })], 1, null)).toEqual({ ok: false, error: "storeLimit" });
  });

  it("doesn't guess between two", () => {
    expect(pickBuildTarget([store("a"), store("b")], 2, null)).toEqual({ ok: false, error: "storeLimit" });
  });
});

describe("what signup already asked", () => {
  it("keeps the seller's name, not one made from a random address", () => {
    expect(signupName({ name: "عود", subdomain: "oud" }, isAutoSubdomain)).toBe("عود");
    expect(signupName({ name: "Oud", subdomain: "oud" }, isAutoSubdomain)).toBe("Oud");
    expect(signupName({ name: "Store 1a2b3c4d", subdomain: "store-1a2b3c4d" }, isAutoSubdomain)).toBeNull();
    expect(signupName({ name: "عود", subdomain: "store-1a2b3c4d" }, isAutoSubdomain)).toBe("عود");
  });

  it("is used only when the description doesn't say otherwise", () => {
    const empty = { storeNameAr: null, storeNameEn: null, industryHint: null, audience: null, tone: null, styleWords: [], taglineAr: null, taglineEn: null, photoKeywordsEn: [], phone: null, whatsapp: null, email: null, socialLinks: [] };
    const state = (about: string) => ({ ...parseBuilderState({ flow: "v2" }), about, storeName: "Nour", storeIndustryId: "beauty" });
    expect(applyIntakeReading(state("حاجات حلوة"), cleanIntakeReading(empty, "حاجات حلوة"))).toMatchObject({ name: "Nour", industryId: "beauty" });
    expect(applyIntakeReading(state("متجر اسمه عود"), cleanIntakeReading({ ...empty, storeNameAr: "عود" }, "متجر اسمه عود")).name).toBe("عود");
    expect(intakeWithoutModel(state("حاجات حلوة"))).toMatchObject({ name: "Nour", industryId: "beauty" });
  });
});
