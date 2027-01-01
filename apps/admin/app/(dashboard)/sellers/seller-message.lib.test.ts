import { describe, expect, it } from "vitest";
import {
  buildSellerWhatsAppMessage,
  countryFromPhone,
  dialectFor,
  messageGreeting,
  resolveMessageCountry,
  sellerMessageActivation,
  sellerMessageOffline,
  type MessageDialect,
  type SellerActivation,
  type SellerMessageInput,
} from "./seller-message.lib";

const message = (over: Partial<SellerMessageInput>) =>
  buildSellerWhatsAppMessage({
    dialect: "eg",
    ownerName: "Painto Ali",
    storeName: "Painteg",
    storeLink: "https://painteg.tallaby.com",
    activation: "needed",
    offline: false,
    ...over,
  });

/** Emoji-like characters (pictographs): the message has none (owner, 2026-12-01). */
const EMOJI = /\p{Extended_Pictographic}/gu;

describe("country and dialect", () => {
  it("reads the dialing code", () => {
    expect(countryFromPhone("01003272830")).toBe("EG");
    expect(countryFromPhone("+966 55 123 4567")).toBe("SA");
    expect(countryFromPhone("00971501234567")).toBe("AE");
    expect(countryFromPhone("+447700900123")).toBeNull();
    expect(countryFromPhone("")).toBeNull();
  });

  it("puts a Gulf store currency first, then the phone", () => {
    expect(resolveMessageCountry({ storeCurrency: "SAR", phones: ["01003272830"] })).toBe("SA");
    expect(resolveMessageCountry({ storeCurrency: "EGP", phones: ["+966551234567"] })).toBe("SA");
    expect(resolveMessageCountry({ storeCurrency: null, phones: [null, "01003272830"] })).toBe("EG");
    expect(resolveMessageCountry({ storeCurrency: "USD", phones: ["+447700900123"] })).toBeNull();
  });

  it("falls back to Egypt only with no phone and an EGP store", () => {
    expect(resolveMessageCountry({ storeCurrency: null, phones: [] })).toBe("EG");
    expect(resolveMessageCountry({ storeCurrency: "EUR", phones: [] })).toBeNull();
  });

  it("maps countries to dialects", () => {
    expect(dialectFor("EG")).toBe("eg");
    expect(dialectFor("SA")).toBe("sa");
    expect(dialectFor("KW")).toBe("gulf");
    expect(dialectFor("JO")).toBe("levant");
    expect(dialectFor(null)).toBe("msa");
  });
});

describe("activation and offline", () => {
  it("is offline for billing only when not activated, no top-up in review and the trial's days are over", () => {
    const after = new Date("2026-12-01T10:00:00Z");
    // Signed up 2026-11-20 (every seller has a 7-day trial since 2027-01-01; it ended 2026-11-27).
    const shortTrial = "2026-11-20T10:00:00Z";
    expect(sellerMessageOffline({ activation: "needed", sellerCreatedAt: shortTrial, at: after })).toBe(true);
    expect(sellerMessageOffline({ activation: "pending", sellerCreatedAt: shortTrial, at: after })).toBe(false);
    expect(sellerMessageOffline({ activation: "active", sellerCreatedAt: shortTrial, at: after })).toBe(false);
    // Still in the trial.
    expect(
      sellerMessageOffline({ activation: "needed", sellerCreatedAt: shortTrial, at: new Date("2026-11-22T10:00:00Z") }),
    ).toBe(false);
    // Signed up before the 2026-11-09 floor: 7 days from the floor.
    expect(sellerMessageOffline({ activation: "needed", sellerCreatedAt: "2026-10-01T10:00:00Z", at: after })).toBe(true);
  });

  it("follows the activation rule", () => {
    const base = { billingLive: true, isPaid: false, hasTopUp: false, hasHadPositiveBalance: false, hasPendingTopUp: false };
    expect(sellerMessageActivation(base)).toBe("needed");
    expect(sellerMessageActivation({ ...base, hasPendingTopUp: true })).toBe("pending");
    expect(sellerMessageActivation({ ...base, hasTopUp: true })).toBe("active");
    expect(sellerMessageActivation({ ...base, hasHadPositiveBalance: true })).toBe("active");
    expect(sellerMessageActivation({ ...base, isPaid: true })).toBe("active");
    expect(sellerMessageActivation({ ...base, billingLive: false })).toBe("active");
  });
});

describe("buildSellerWhatsAppMessage", () => {
  const dialects: MessageDialect[] = ["eg", "sa", "gulf", "levant", "msa"];
  const activations: SellerActivation[] = ["needed", "pending", "active"];

  // Cairo is UTC+2 on these dates (no summer time in November).
  const morning = new Date("2026-11-17T07:00:00Z"); // 09:00 Cairo
  const afternoon = new Date("2026-11-17T13:00:00Z"); // 15:00 Cairo
  const WALLET = "https://dashboard.tallaby.com/wallet";

  // The message for everyone but offline stores: who, which store and its link, one question.
  const LINK = "https://painteg.tallaby.com";
  const FULL: Record<MessageDialect, string> = {
    eg: `مساء الخير، مع حضرتك عمر من منصة طلبي.\n\nبتابع مع حضرتك تجهيز متجرك «Painteg» اللي فتحته معانا.\n${LINK}\n\nخلصت تجهيزه، ولا محتاج مساعدة في أي خطوة؟`,
    sa: `مساء الخير، معك عمر من منصة طلبي.\n\nأتابع معك تجهيز متجرك «Painteg» اللي فتحته معنا.\n${LINK}\n\nخلّصت تجهيزه، ولا تحتاج مساعدة في أي خطوة؟`,
    gulf: `مساء الخير، معك عمر من منصة طلبي.\n\nأتابع معك تجهيز متجرك «Painteg» اللي فتحته معنا.\n${LINK}\n\nخلّصت تجهيزه، ولا تحتاج مساعدة في أي خطوة؟`,
    levant: `مساء الخير، معك عمر من منصة طلبي.\n\nعم تابع معك تجهيز متجرك «Painteg» اللي فتحته عنا.\n${LINK}\n\nخلّصت تجهيزه، ولا بدك مساعدة بأي خطوة؟`,
    msa: `مساء الخير، معك عمر من منصة طلبي.\n\nأتابع معك تجهيز متجرك «Painteg» الذي فتحته معنا.\n${LINK}\n\nهل انتهيت من تجهيزه، أم تحتاج إلى مساعدة في أي خطوة؟`,
  };

  for (const dialect of dialects) {
    it(`${dialect}: not offline, the same message whatever the activation, never asking for money`, () => {
      const first = message({ dialect, now: afternoon });
      expect(first).toBe(FULL[dialect]);
      expect(first).not.toMatch(/محفظ|شحن|رصيد|wallet|دولار|جنيه|ريال|رسوم/i);
      for (const activation of activations)
        expect(message({ dialect, activation, ownerName: null, now: afternoon })).toBe(first);
    });

    it(`${dialect}: a store that isn't public is named without a link`, () => {
      expect(message({ dialect, storeLink: null, now: afternoon })).toBe(FULL[dialect].replace(`\n${LINK}`, ""));
    });

    it(`${dialect}: only the greeting changes in the morning`, () => {
      expect(message({ dialect, now: morning })).toBe(FULL[dialect].replace("مساء الخير", "صباح الخير"));
    });

    it(`${dialect}: offline, says there is no wallet balance and asks for a top-up`, () => {
      const lines = message({ dialect, offline: true, walletUrl: WALLET, now: afternoon }).split("\n");
      expect(lines).toHaveLength(5);
      expect(lines.slice(0, 2)).toEqual(FULL[dialect].split("\n").slice(0, 2));
      expect(lines[2]).toMatch(/متجر.*رصيد/);
      expect(lines[3]).toMatch(/اشحن المحفظة/);
      expect(lines[4]).toBe(WALLET);
    });

    it(`${dialect}: no emoji in any case`, () => {
      for (const offline of [false, true])
        expect(message({ dialect, offline, walletUrl: WALLET, now: afternoon }).match(EMOJI)).toBeNull();
    });
  }

  it("eg: offline, with no link when there is no wallet URL", () => {
    expect(message({ offline: true, now: afternoon })).toBe(
      [
        "مساء الخير، مع حضرتك عمر من منصة طلبي.",
        "",
        "متجر حضرتك وقف مؤقتًا لأن المحفظة مفيهاش رصيد.",
        "اشحن المحفظة والمتجر يرجع يشتغل على طول.",
      ].join("\n"),
    );
  });

  it("a top-up in review (or an activated seller) is never asked for money", () => {
    for (const activation of ["pending", "active"] as const)
      expect(message({ activation, offline: true, walletUrl: WALLET, now: afternoon })).toBe(FULL.eg);
  });

  it("defaults to the current time", () => {
    expect(message({})).toMatch(/^(صباح|مساء) الخير، مع حضرتك عمر/);
  });
});

describe("messageGreeting", () => {
  it("switches at 12:00 noon in Cairo", () => {
    expect(messageGreeting(new Date("2026-11-17T09:59:00Z"))).toBe("صباح الخير"); // 11:59 Cairo
    expect(messageGreeting(new Date("2026-11-17T10:00:00Z"))).toBe("مساء الخير"); // 12:00 Cairo
    expect(messageGreeting(new Date("2026-11-17T21:59:00Z"))).toBe("مساء الخير"); // 23:59 Cairo
  });

  it("is morning again after midnight in Cairo", () => {
    expect(messageGreeting(new Date("2026-11-16T22:00:00Z"))).toBe("صباح الخير"); // 00:00 Cairo
    expect(messageGreeting(new Date("2026-11-16T22:30:00Z"))).toBe("صباح الخير"); // 00:30 Cairo
  });

  it("reads Cairo's clock, not UTC", () => {
    // 10:30 UTC is still morning in UTC, but 12:30 in Cairo.
    expect(messageGreeting(new Date("2026-11-17T10:30:00Z"))).toBe("مساء الخير");
    // 22:30 UTC is evening in UTC, but 00:30 the next day in Cairo.
    expect(messageGreeting(new Date("2026-11-17T22:30:00Z"))).toBe("صباح الخير");
  });

  it("follows Cairo summer time (UTC+3)", () => {
    expect(messageGreeting(new Date("2026-07-01T08:59:00Z"))).toBe("صباح الخير"); // 11:59 Cairo
    expect(messageGreeting(new Date("2026-07-01T09:00:00Z"))).toBe("مساء الخير"); // 12:00 Cairo
  });
});
