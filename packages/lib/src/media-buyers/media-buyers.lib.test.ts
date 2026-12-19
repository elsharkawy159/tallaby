import { describe, expect, it } from "vitest";
import { parseSellerPhone } from "../sellers/seller-phone.lib";
import {
  isOwnMediaBuyerPhotoPath,
  buildMediaBuyerPhotoPath,
  mediaBuyerProfileInputSchema,
  needsReReview,
  MEDIA_BUYER_FORM_LINK_KEYS,
  MEDIA_BUYER_LINK_KEYS,
  normalizeContactPhone,
  normalizeMediaBuyerLink,
  normalizeWhatsappLink,
  parseMediaBuyerFilters,
  whatsappUrl,
  MEDIA_BUYERS_PAGE_SIZE,
} from "./media-buyers.lib";

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const FILE = "33333333-3333-4333-8333-333333333333";

const base = {
  displayName: "Omar Ads",
  photoPath: null,
  yearsExperience: 3,
  about: "I run Meta and TikTok ads for online stores in Egypt.",
  chargeModel: "fixed",
  email: "Omar@Example.com",
  phone: "01012345678",
  links: {},
  platforms: ["meta"],
};

describe("normalizeContactPhone", () => {
  it.each([
    ["01012345678", "+201012345678"],
    ["010 1234 5678", "+201012345678"],
    ["010-1234-5678", "+201012345678"],
    ["01112345678", "+201112345678"],
    ["01212345678", "+201212345678"],
    ["01512345678", "+201512345678"],
    ["+201012345678", "+201012345678"],
    ["00201012345678", "+201012345678"],
    ["+966501234567", "+966501234567"],
    ["+1 (415) 555-0100", "+14155550100"],
  ])("accepts %s", (raw, expected) => {
    expect(normalizeContactPhone(raw)).toBe(expected);
  });

  it.each(["", "   ", "abc", "0101234567", "010123456789", "01312345678", "+12", "+1234567890123456", "123456789", "+20-abc", "01012345678x"])(
    "rejects %j",
    (raw) => {
      expect(normalizeContactPhone(raw)).toBeNull();
    },
  );
});

describe("normalizeWhatsappLink / whatsappUrl", () => {
  it("accepts a number or a wa.me link and rejects other hosts", () => {
    expect(normalizeWhatsappLink("01012345678")).toBe("https://wa.me/201012345678");
    expect(normalizeWhatsappLink("+966501234567")).toBe("https://wa.me/966501234567");
    expect(normalizeWhatsappLink("https://wa.me/201012345678")).toBe("https://wa.me/201012345678");
    expect(normalizeWhatsappLink("https://wa.me/201012345678?text=hi")).toBe("https://wa.me/201012345678");
    expect(normalizeWhatsappLink("https://evil.com/201012345678")).toBeNull();
    expect(normalizeWhatsappLink("https://wa.me.evil.com/201012345678")).toBeNull();
    expect(normalizeWhatsappLink("http://wa.me/201012345678")).toBeNull();
    expect(normalizeWhatsappLink("javascript:alert(1)")).toBeNull();
    expect(normalizeWhatsappLink("https://wa.me/abc")).toBeNull();
    expect(normalizeWhatsappLink("")).toBeNull();
  });

  it("falls back to the contact phone", () => {
    expect(whatsappUrl(null, "+201012345678")).toBe("https://wa.me/201012345678");
    expect(whatsappUrl("https://wa.me/966501234567", "+201012345678")).toBe("https://wa.me/966501234567");
    expect(whatsappUrl("https://evil.com/x", "+201012345678")).toBe("https://wa.me/201012345678");
  });
});

describe("mediaBuyerProfileInputSchema", () => {
  it("normalizes a valid profile", () => {
    const out = mediaBuyerProfileInputSchema.parse(base);
    expect(out.email).toBe("omar@example.com");
    expect(out.phone).toBe("+201012345678");
    expect(out.links).toEqual({});
    expect(out.platforms).toEqual(["meta"]);
  });

  it("enforces the limits", () => {
    const bad = (patch: object) => mediaBuyerProfileInputSchema.safeParse({ ...base, ...patch }).success;
    expect(bad({ displayName: "A" })).toBe(false);
    expect(bad({ displayName: "A".repeat(81) })).toBe(false);
    expect(bad({ displayName: "A".repeat(80) })).toBe(true);
    expect(bad({ about: "short" })).toBe(false);
    expect(bad({ about: "a".repeat(1001) })).toBe(false);
    expect(bad({ about: "a".repeat(1000) })).toBe(true);
    expect(bad({ yearsExperience: -1 })).toBe(false);
    expect(bad({ yearsExperience: 51 })).toBe(false);
    expect(bad({ yearsExperience: 1.5 })).toBe(false);
    expect(bad({ yearsExperience: 50 })).toBe(true);
    expect(bad({ chargeModel: "free" })).toBe(false);
    expect(bad({ email: "nope" })).toBe(false);
    expect(bad({ phone: "junk" })).toBe(false);
    expect(bad({ phone: "" })).toBe(false);
    expect(bad({ platforms: ["meta", "x"] })).toBe(false);
    // Duplicates collapse, so five distinct values is the most a profile can hold.
    expect(bad({ platforms: ["meta", "tiktok", "google", "snapchat", "other", "meta"] })).toBe(true);
    expect(bad({ platforms: Array.from({ length: 11 }, () => "meta") })).toBe(false);
  });

  it("dedupes platforms and cleans links", () => {
    const out = mediaBuyerProfileInputSchema.parse({
      ...base,
      platforms: ["meta", "meta", "tiktok"],
      links: {
        whatsapp: "01012345678",
        facebook: "https://facebook.com/omar",
        instagram: "  ",
        website: "https://omar.example.com",
      },
    });
    expect(out.platforms).toEqual(["meta", "tiktok"]);
    expect(out.links).toEqual({
      whatsapp: "https://wa.me/201012345678",
      facebook: "https://facebook.com/omar",
      website: "https://omar.example.com",
    });
  });

  it("rejects http links, javascript links, long links, unknown keys and a foreign whatsapp host", () => {
    const bad = (links: object) => mediaBuyerProfileInputSchema.safeParse({ ...base, links }).success;
    expect(bad({ facebook: "http://facebook.com/x" })).toBe(false);
    expect(bad({ website: "javascript:alert(1)" })).toBe(false);
    expect(bad({ website: `https://example.com/${"a".repeat(300)}` })).toBe(false);
    expect(bad({ whatsapp: "https://evil.com/201012345678" })).toBe(false);
    expect(bad({ evil: "https://x.com" })).toBe(false);
  });
});

describe("photo paths", () => {
  it("builds and checks only the caller's own path", () => {
    const path = buildMediaBuyerPhotoPath(USER, FILE, "image/png");
    expect(path).toBe(`${USER}/${FILE}.png`);
    expect(isOwnMediaBuyerPhotoPath(USER, path)).toBe(true);
    expect(isOwnMediaBuyerPhotoPath(OTHER, path)).toBe(false);
    expect(isOwnMediaBuyerPhotoPath(USER, `${OTHER}/${FILE}.png`)).toBe(false);
    expect(isOwnMediaBuyerPhotoPath(USER, `${USER}/../${OTHER}/${FILE}.png`)).toBe(false);
    expect(isOwnMediaBuyerPhotoPath(USER, `${USER}/${FILE}.gif`)).toBe(false);
    expect(isOwnMediaBuyerPhotoPath(USER, null)).toBe(false);
    expect(buildMediaBuyerPhotoPath(USER, FILE, "image/gif")).toBeNull();
    expect(buildMediaBuyerPhotoPath("nope", FILE, "image/png")).toBeNull();
  });
});

describe("needsReReview", () => {
  const prev = mediaBuyerProfileInputSchema.parse({
    ...base,
    links: { facebook: "https://facebook.com/omar" },
  });
  it("is false when only years, charge model or platforms change", () => {
    expect(needsReReview(prev, { ...prev, yearsExperience: 9 })).toBe(false);
    expect(needsReReview(prev, { ...prev, chargeModel: "both" })).toBe(false);
    expect(needsReReview(prev, { ...prev, platforms: ["google"] })).toBe(false);
    expect(needsReReview(prev, { ...prev })).toBe(false);
  });
  it("is true when text, photo or contact change", () => {
    expect(needsReReview(prev, { ...prev, displayName: "Other" })).toBe(true);
    expect(needsReReview(prev, { ...prev, photoPath: `${USER}/${FILE}.png` })).toBe(true);
    expect(needsReReview(prev, { ...prev, about: `${prev.about} more` })).toBe(true);
    expect(needsReReview(prev, { ...prev, email: "new@example.com" })).toBe(true);
    expect(needsReReview(prev, { ...prev, phone: "+201112345678" })).toBe(true);
    expect(needsReReview(prev, { ...prev, links: { facebook: "https://facebook.com/other" } })).toBe(true);
    expect(needsReReview(prev, { ...prev, links: {} })).toBe(true);
  });
  it("ignores link key order", () => {
    const a = { ...prev, links: { facebook: "https://f.com/a", website: "https://w.com" } };
    const b = { ...prev, links: { website: "https://w.com", facebook: "https://f.com/a" } };
    expect(needsReReview(a, b)).toBe(false);
  });
});

describe("parseMediaBuyerFilters", () => {
  it("defaults to page 1 and no filters", () => {
    expect(parseMediaBuyerFilters({})).toEqual({ page: 1 });
  });
  it("reads valid values and ignores junk", () => {
    expect(parseMediaBuyerFilters({ charge: "percent", years: "3", platform: "meta", page: "2" })).toEqual({
      chargeModel: "percent",
      minYears: 3,
      platform: "meta",
      page: 2,
    });
    expect(parseMediaBuyerFilters({ charge: "free", years: "-4", platform: "x", page: "0" })).toEqual({ page: 1 });
    expect(parseMediaBuyerFilters({ years: "abc", page: "abc" })).toEqual({ page: 1 });
    expect(parseMediaBuyerFilters({ years: "999", page: "99999" })).toEqual({ minYears: 50, page: 1000 });
  });
  it("takes the first of repeated params", () => {
    expect(parseMediaBuyerFilters({ charge: ["fixed", "both"], page: ["3", "4"] })).toEqual({ chargeModel: "fixed", page: 3 });
  });
  it("exposes the page size", () => {
    expect(MEDIA_BUYERS_PAGE_SIZE).toBe(24);
  });
});

describe("link keys", () => {
  it("keeps every key a profile could hold before the shared platform list", () => {
    for (const key of ["whatsapp", "facebook", "instagram", "tiktok", "website", "other"]) {
      expect(MEDIA_BUYER_LINK_KEYS as readonly string[]).toContain(key);
    }
  });
  it("offers only keys the schema accepts", () => {
    for (const key of MEDIA_BUYER_FORM_LINK_KEYS) expect(MEDIA_BUYER_LINK_KEYS as readonly string[]).toContain(key);
    expect(MEDIA_BUYER_FORM_LINK_KEYS).toContain("youtube");
    expect(MEDIA_BUYER_FORM_LINK_KEYS).toContain("website");
  });
  it("accepts the new platforms and turns handles into links", () => {
    const out = mediaBuyerProfileInputSchema.parse({
      ...base,
      links: { tiktok: "@omar.ads", youtube: "https://youtube.com/@omar", linkedin: "linkedin.com/in/omar", telegram: "omar_ads" },
    });
    expect(out.links).toEqual({
      tiktok: "https://www.tiktok.com/@omar.ads",
      youtube: "https://youtube.com/@omar",
      linkedin: "https://linkedin.com/in/omar",
      telegram: "https://t.me/omar_ads",
    });
  });
  it("keeps the older other key and rejects a link on the wrong platform", () => {
    expect(mediaBuyerProfileInputSchema.parse({ ...base, links: { other: "https://omar.example.com/me" } }).links).toEqual({ other: "https://omar.example.com/me" });
    expect(normalizeMediaBuyerLink("facebook", "https://evil.com/omar")).toBeNull();
    expect(normalizeMediaBuyerLink("youtube", "http://youtube.com/@omar")).toBeNull();
    expect(normalizeMediaBuyerLink("website", "omar.example.com")).toBe("https://omar.example.com");
    expect(normalizeMediaBuyerLink("website", "javascript:alert(1)")).toBeNull();
    expect(normalizeMediaBuyerLink("nope", "https://x.com")).toBeNull();
  });
});

describe("phone input value handoff", () => {
  // What the shared PhoneInput sends (parseSellerPhone().value) must be accepted by the profile schema.
  it.each([
    ["01012345678", "EG", "+201012345678"],
    ["+967 730 102 337", "EG", "+967730102337"],
    ["0551234567", "SA", "+966551234567"],
  ])("%s in %s becomes %s", (typed, country, expected) => {
    const sent = parseSellerPhone(typed, country as never)?.value ?? "";
    expect(normalizeContactPhone(sent)).toBe(expected);
    expect(mediaBuyerProfileInputSchema.parse({ ...base, phone: sent }).phone).toBe(expected);
  });
  it("sends an empty value for a number that is not valid, which the schema rejects", () => {
    expect(parseSellerPhone("123", "EG")).toBeNull();
    expect(mediaBuyerProfileInputSchema.safeParse({ ...base, phone: "" }).success).toBe(false);
  });
});
