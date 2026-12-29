import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildFreelancerImagePath,
  contactUrl,
  freelancerImageProblem,
  freelancerImageUrl,
  freelancerPhone,
  freelancerPrice,
  freelancerProfileSchema,
  freelancerRatingSchema,
  freelancerReasonSchema,
  freelancerServiceSchema,
  freelancerWelcomeSchema,
  freelancerWorkSchema,
  isOwnFreelancerImagePath,
  ratingAverage,
  ratingScore,
  sameServiceContent,
  serviceContentOf,
  serviceState,
  telegramName,
} from "./freelancers.lib";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const FILE = "33333333-3333-4333-8333-333333333333";
const COVER = `${ME}/${FILE}.webp`;

const service = {
  title: "Meta ads for your store",
  category: "media_buying",
  description: "I run your ads on Meta, test the pictures and send you a report every week.",
  coverPath: COVER,
  galleryPaths: [],
  deliveryDays: null,
  revisions: null,
  faqs: [],
  priceFrom: null,
  currency: "EGP",
  isVisible: true,
};

describe("freelancerPhone", () => {
  it.each([
    ["01012345678", "+201012345678"],
    ["٠١٠ ١٢٣٤ ٥٦٧٨", "+201012345678"],
    ["0020 10 1234 5678", "+201012345678"],
    ["+966 50 123 4567", "+966501234567"],
    // Pasted from a chat: invisible direction marks around the number.
    ["\u202a+20 101 234 5678\u202c", "+201012345678"],
  ])("reads %j", (raw, expected) => {
    expect(freelancerPhone(raw)).toBe(expected);
  });

  it.each(["", "abc", "12345", "+12", "01312345678", "+2010123456789012"])("refuses %j", (raw) => {
    expect(freelancerPhone(raw)).toBeNull();
  });
});

describe("telegramName", () => {
  it.each(["https://t.me/ahmed_ads", "@ahmed_ads", "ahmed_ads", "t.me/ahmed_ads"])("reads %j", (raw) => {
    expect(telegramName(raw)).toBe("ahmed_ads");
  });
  it.each(["", "@abc", "https://t.me/joinchat/AAAA", "https://evil.example/ahmed_ads", "a b c d e"])("refuses %j", (raw) => {
    expect(telegramName(raw)).toBeNull();
  });
});

describe("ratings", () => {
  it.each([
    [600, 2940, 4.89],
    [20, 100, 4.7],
    [1, 5, 3.75],
    [0, 0, 3.5],
    [5, 10, 2.75],
  ])("%i ratings adding up to %i score %f", (count, sum, score) => {
    expect(ratingScore(count, sum)).toBeCloseTo(score, 2);
  });

  it("shows the real average with one decimal, and nothing without ratings", () => {
    expect(ratingAverage(0, 0)).toBeNull();
    expect(ratingAverage(3, 14)).toBe(4.7);
  });
});

describe("freelancerPrice", () => {
  it.each([
    ["1500.00", "EGP", "ar", "1,500 جنيه"],
    ["1500.00", "EGP", "en", "1,500 EGP"],
    ["99.50", "SAR", "ar", "99.5 ريال"],
    ["20.00", "USD", "en", "20 USD"],
  ] as const)("%s %s in %s reads %s", (amount, currency, locale, text) => {
    expect(freelancerPrice(amount, currency, locale)).toBe(text);
  });
});

describe("images", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds a path only for a real picture type", () => {
    expect(buildFreelancerImagePath(ME, FILE, "image/webp")).toBe(COVER);
    expect(buildFreelancerImagePath(ME, FILE, "image/svg+xml")).toBeNull();
    expect(buildFreelancerImagePath("../x", FILE, "image/png")).toBeNull();
  });

  it("accepts only paths in the freelancer's own folder", () => {
    expect(isOwnFreelancerImagePath(ME, COVER)).toBe(true);
    expect(isOwnFreelancerImagePath(ME, `${OTHER}/${FILE}.webp`)).toBe(false);
    expect(isOwnFreelancerImagePath(ME, `${ME}/../${OTHER}/${FILE}.webp`)).toBe(false);
    expect(isOwnFreelancerImagePath(ME, `${ME}/${FILE}.svg`)).toBe(false);
  });

  it("names what is wrong with a file", () => {
    expect(freelancerImageProblem({ type: "image/png", size: 5 * 1024 * 1024 })).toBeNull();
    expect(freelancerImageProblem({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toBe("size");
    expect(freelancerImageProblem({ type: "image/png", size: 0 })).toBe("size");
    expect(freelancerImageProblem({ type: "image/gif", size: 10 })).toBe("type");
  });

  it("builds the public address", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co/");
    expect(freelancerImageUrl(COVER)).toBe(`https://x.supabase.co/storage/v1/object/public/freelancers/${COVER}`);
    expect(freelancerImageUrl(null)).toBeNull();
  });
});

describe("contactUrl", () => {
  it("keeps the whole message in one WhatsApp parameter", () => {
    const url = new URL(contactUrl("whatsapp", "+201012345678", "أهلاً & سلام\n#1?"));
    expect(url.origin + url.pathname).toBe("https://wa.me/201012345678");
    expect([...url.searchParams]).toEqual([["text", "أهلاً & سلام\n#1?"]]);
  });

  it("builds the other ways", () => {
    expect(contactUrl("phone", "+201012345678", "")).toBe("tel:+201012345678");
    expect(contactUrl("telegram", "ahmed_ads", "")).toBe("https://t.me/ahmed_ads");
    expect(contactUrl("email", "a+b@example.test", "Hi & bye")).toBe("mailto:a%2Bb@example.test?body=Hi%20%26%20bye");
  });
});

describe("welcome and profile", () => {
  const welcome = { displayName: "  Ahmed Ali ", jobTitle: "Media buyer", country: "eg", whatsapp: "01012345678" };

  it("cleans the first step", () => {
    expect(freelancerWelcomeSchema.parse(welcome)).toEqual({
      displayName: "Ahmed Ali",
      jobTitle: "Media buyer",
      country: "EG",
      whatsapp: "+201012345678",
    });
  });

  it.each([
    [{ displayName: "A" }],
    // Two UTF-16 units but one character: the database would refuse it.
    [{ displayName: "👍" }],
    [{ displayName: "x".repeat(81) }],
    [{ jobTitle: " " }],
    [{ country: "Egypt" }],
    [{ whatsapp: "" }],
  ])("refuses %j", (change) => {
    expect(freelancerWelcomeSchema.safeParse({ ...welcome, ...change }).success).toBe(false);
  });

  it("saves empty optional contacts as null and cleans the skills", () => {
    const profile = freelancerProfileSchema.parse({
      ...welcome,
      username: " Ahmed-ALI ", city: "", languages: ["en", "ar", "en"], coverPath: null, isAvailable: true,
      photoPath: null,
      bio: "Line one\r\nLine two\u0000",
      skills: [" Meta ads ", "meta ADS", "", "TikTok"],
      phone: "",
      telegram: " ",
      contactEmail: "",
    });
    expect(profile).toMatchObject({ username: "ahmed-ali", languages: ["ar", "en"], bio: "Line one\nLine two", skills: ["Meta ads", "TikTok"], phone: null, telegram: null, contactEmail: null });
  });

  it("refuses a wrong optional contact instead of dropping it", () => {
    const base = { ...welcome, username: "ahmed-ali", city: "", languages: [], coverPath: null, isAvailable: true, photoPath: null, bio: "", skills: [], phone: "", telegram: "", contactEmail: "" };
    expect(freelancerProfileSchema.safeParse(base).success).toBe(true);
    for (const change of [{ phone: "12" }, { telegram: "@abc" }, { contactEmail: "nope" }, { skills: Array.from({ length: 16 }, (_, i) => `s${i}`) }, { skills: ["x".repeat(31)] }]) {
      expect(freelancerProfileSchema.safeParse({ ...base, ...change }).success).toBe(false);
    }
  });
});

describe("freelancerServiceSchema", () => {
  it("reads a price in Arabic or English digits", () => {
    expect(freelancerServiceSchema.parse({ ...service, priceFrom: "١٬٥٠٠٫٥" }).priceFrom).toBe("1500.50");
    expect(freelancerServiceSchema.parse({ ...service, priceFrom: "1,500" }).priceFrom).toBe("1500.00");
    expect(freelancerServiceSchema.parse({ ...service, priceFrom: " " }).priceFrom).toBeNull();
  });

  it.each([
    [{ title: "Ads" }],
    [{ category: "Not a key" }],
    [{ deliveryDays: 0 }],
    [{ revisions: 51 }],
    [{ faqs: [{ q: "Question?", a: " " }] }],
    [{ description: "Too short" }],
    [{ description: "x".repeat(8001) }],
    [{ coverPath: null }],
    [{ galleryPaths: Array.from({ length: 9 }, () => COVER) }],
    [{ priceFrom: "0" }],
    [{ priceFrom: "-5" }],
    [{ priceFrom: "12.345" }],
    [{ priceFrom: "12,5" }],
    [{ priceFrom: "99999999" }],
    [{ currency: "USDT" }],
  ])("refuses %j", (change) => {
    expect(freelancerServiceSchema.safeParse({ ...service, ...change }).success).toBe(false);
  });

  it("compares only the text and pictures Admin reviews", () => {
    const parsed = freelancerServiceSchema.parse(service);
    const content = serviceContentOf(parsed);
    expect(Object.keys(content).sort()).toEqual(["category", "coverPath", "description", "faqs", "galleryPaths", "title"]);
    expect(sameServiceContent(content, serviceContentOf({ ...parsed, priceFrom: "10.00", deliveryDays: 3, isVisible: false }))).toBe(true);
    // An edit that waited since before 0227 has no questions.
    expect(sameServiceContent(content, serviceContentOf({ ...content, faqs: undefined }))).toBe(true);
    expect(sameServiceContent(content, { ...content, title: "Other title" })).toBe(false);
    expect(sameServiceContent(content, { ...content, galleryPaths: [COVER] })).toBe(false);
  });
});

describe("freelancerWorkSchema", () => {
  const work = { title: "Store launch", link: "", description: "", coverPath: COVER, imagePaths: [] };

  it("takes an https link, with or without https:// typed", () => {
    expect(freelancerWorkSchema.parse({ ...work, link: "https://example.com/a?b=1" }).link).toBe("https://example.com/a?b=1");
    expect(freelancerWorkSchema.parse({ ...work, link: "example.com/a" }).link).toBe("https://example.com/a");
    expect(freelancerWorkSchema.parse(work).link).toBeNull();
  });

  it.each(["http://example.com", "javascript:alert(1)", "https://user:pass@example.com", "https://localhost", "not a link", "https://wa.me/201012345678", "https://api.whatsapp.com/send?phone=20101", "t.me/mona"])("refuses %j", (link) => {
    expect(freelancerWorkSchema.safeParse({ ...work, link }).success).toBe(false);
  });
});

describe("ratings and reasons", () => {
  it("takes whole stars from 1 to 5", () => {
    const rating = { serviceId: FILE, storeId: OTHER, stars: 5, comment: " " };
    expect(freelancerRatingSchema.parse(rating)).toEqual({ serviceId: FILE, storeId: OTHER, stars: 5, comment: null });
    for (const stars of [0, 6, 4.5, "5"]) expect(freelancerRatingSchema.safeParse({ ...rating, stars }).success).toBe(false);
    expect(freelancerRatingSchema.safeParse({ ...rating, comment: "x".repeat(501) }).success).toBe(false);
  });

  it("needs a real reason", () => {
    expect(freelancerReasonSchema.parse("  Blurry cover ")).toBe("Blurry cover");
    expect(freelancerReasonSchema.safeParse(" . ").success).toBe(false);
    expect(freelancerReasonSchema.safeParse("x".repeat(501)).success).toBe(false);
  });
});

describe("serviceState", () => {
  const live = { status: "approved", isVisible: true, pendingChanges: null, changesRejectReason: null };
  const edit = { title: "New title" };
  it.each([
    [{ ...live, status: "pending" }, "in_review"],
    [live, "live"],
    [{ ...live, isVisible: false }, "hidden"],
    [{ ...live, status: "rejected" }, "rejected"],
    [{ ...live, pendingChanges: edit }, "edit_in_review"],
    [{ ...live, pendingChanges: edit, changesRejectReason: "Blurry" }, "edit_rejected"],
  ])("%j is %s", (row, state) => {
    expect(serviceState(row)).toBe(state);
  });
});
