import { describe, expect, it } from "vitest";
import {
  buildSellerWhatsAppMessage,
  countryFromPhone,
  dialectFor,
  messageGreeting,
  resolveMessageCountry,
  sellerMessageActivation,
  sellerMessageOffline,
  sellerMessageSteps,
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
    steps: [],
    activation: "needed",
    offline: null,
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

describe("step and activation", () => {
  it("lists the open setup steps in the checklist's order", () => {
    const done = { hasActiveProduct: true, templateChosen: true, identitySet: true };
    expect(sellerMessageSteps(done)).toEqual([]);
    expect(sellerMessageSteps({ hasActiveProduct: false, templateChosen: false, identitySet: false })).toEqual([
      "product",
      "theme",
      "identity",
    ]);
    expect(sellerMessageSteps({ ...done, templateChosen: false })).toEqual(["theme"]);
    expect(sellerMessageSteps({ ...done, hasActiveProduct: false, identitySet: false })).toEqual(["product", "identity"]);
  });

  it("is offline for billing only when not activated, no top-up in review and the trial's days are over", () => {
    const after = new Date("2026-12-01T10:00:00Z");
    // Signed up 2026-11-20 (7-day trial, ended 2026-11-27).
    const shortTrial = "2026-11-20T10:00:00Z";
    expect(sellerMessageOffline({ activation: "needed", sellerCreatedAt: shortTrial, at: after })).toEqual({ trialDays: 7 });
    expect(sellerMessageOffline({ activation: "pending", sellerCreatedAt: shortTrial, at: after })).toBeNull();
    expect(sellerMessageOffline({ activation: "active", sellerCreatedAt: shortTrial, at: after })).toBeNull();
    // Still in the trial.
    expect(
      sellerMessageOffline({ activation: "needed", sellerCreatedAt: shortTrial, at: new Date("2026-11-25T10:00:00Z") }),
    ).toBeNull();
    // Signed up before 2026-11-16: 14 days from the 2026-11-09 floor.
    expect(sellerMessageOffline({ activation: "needed", sellerCreatedAt: "2026-10-01T10:00:00Z", at: after })).toEqual({
      trialDays: 14,
    });
  });

  it("follows the activation rule", () => {
    const base = { usdLive: true, isPro: false, hasTopUp: false, hasHadPositiveBalance: false, hasPendingTopUp: false };
    expect(sellerMessageActivation(base)).toBe("needed");
    expect(sellerMessageActivation({ ...base, hasPendingTopUp: true })).toBe("pending");
    expect(sellerMessageActivation({ ...base, hasTopUp: true })).toBe("active");
    expect(sellerMessageActivation({ ...base, hasHadPositiveBalance: true })).toBe("active");
    expect(sellerMessageActivation({ ...base, isPro: true })).toBe("active");
    expect(sellerMessageActivation({ ...base, usdLive: false })).toBe("active");
  });
});

describe("buildSellerWhatsAppMessage", () => {
  const dialects: MessageDialect[] = ["eg", "sa", "gulf", "levant", "msa"];
  const activations: SellerActivation[] = ["needed", "pending", "active"];

  // Cairo is UTC+2 on these dates (no summer time in November).
  const morning = new Date("2026-11-17T07:00:00Z"); // 09:00 Cairo
  const afternoon = new Date("2026-11-17T13:00:00Z"); // 15:00 Cairo
  const offline7 = { trialDays: 7 };
  const WALLET = "https://dashboard.tallaby.com/wallet";

  // The "ready" message: three lines, unchanged since 2026-11-17.
  const FULL: Record<MessageDialect, string> = {
    eg: "مساء الخير يا فندم\nمع حضرتك عمر من منصة طلبي\nحضرتك سجلت معانا، وبتابع معاك لو محتاج أي مساعدة.",
    sa: "مساء الخير\nمعك عمر من منصة طلبي\nسجّلت معنا، وأتابع معك إذا احتجت أي مساعدة.",
    gulf: "مساء الخير\nمعك عمر من منصة طلبي\nسجّلت معنا، وأتابع معك إذا احتجت أي مساعدة.",
    levant: "مساء الخير\nمعك عمر من منصة طلبي\nسجّلت عنا، وعم تابع معك إذا بدك أي مساعدة.",
    msa: "مساء الخير\nمعك عمر من منصة طلبي\nلقد سجّلت معنا، وأتابع معك إن احتجت أي مساعدة.",
  };

  for (const dialect of dialects) {
    it(`${dialect}: ready, the same three lines whatever the activation, never asking for money`, () => {
      const first = message({ dialect, now: afternoon });
      expect(first).toBe(FULL[dialect]);
      expect(first.split("\n")).toHaveLength(3);
      expect(first).not.toMatch(/محفظ|شحن|رصيد|wallet|دولار|جنيه|ريال|رسوم/i);
      for (const activation of activations)
        expect(message({ dialect, activation, ownerName: null, now: afternoon })).toBe(first);
    });

    it(`${dialect}: only the greeting changes in the morning`, () => {
      expect(message({ dialect, now: morning })).toBe(FULL[dialect].replace("مساء الخير", "صباح الخير"));
    });

    it(`${dialect}: the offline line says the trial's length, 7 or 14 days`, () => {
      const seven = message({ dialect, offline: offline7, now: afternoon });
      expect(seven).toMatch(/\(7 أيام\)/);
      expect(seven).toMatch(/المحفظة/);
      expect(seven).not.toMatch(/مساعدة/);
      const fourteen = message({ dialect, offline: { trialDays: 14 }, now: afternoon });
      expect(fourteen).toContain(dialect === "msa" ? "(14 يومًا)" : "(14 يوم)");
    });

    it(`${dialect}: no emoji in any case`, () => {
      for (const offline of [null, offline7])
        for (const steps of [[], ["product"], ["product", "theme", "identity"]] as const)
          expect(message({ dialect, offline, steps, walletUrl: WALLET, now: afternoon }).match(EMOJI)).toBeNull();
    });
  }

  it("eg: offline and steps, the offline part first", () => {
    expect(
      message({ offline: offline7, steps: ["product", "theme"], walletUrl: WALLET, now: afternoon }),
    ).toBe(
      [
        "مساء الخير يا فندم",
        "مع حضرتك عمر من منصة طلبي",
        "فترة التجربة (7 أيام) خلصت من غير شحن للمحفظة، فالمتجر وقف مؤقتًا.",
        "لو حضرتك شحنت المحفظة، المتجر يرجع يشتغل على طول.",
        WALLET,
        "فاضل خطوات بسيطة ومتجر حضرتك يبقى جاهز:",
        "1. ضيف أول منتج",
        "2. اختار تصميم للمتجر",
      ].join("\n"),
    );
  });

  it("eg: offline only, with no link when there is no wallet URL", () => {
    expect(message({ offline: { trialDays: 14 }, now: afternoon })).toBe(
      [
        "مساء الخير يا فندم",
        "مع حضرتك عمر من منصة طلبي",
        "فترة التجربة (14 يوم) خلصت من غير شحن للمحفظة، فالمتجر وقف مؤقتًا.",
        "لو حضرتك شحنت المحفظة، المتجر يرجع يشتغل على طول.",
      ].join("\n"),
    );
  });

  it("msa: steps only, numbered, never asking for money", () => {
    const text = message({ dialect: "msa", steps: ["product", "theme", "identity"], now: afternoon });
    expect(text).toBe(
      [
        "مساء الخير",
        "معك عمر من منصة طلبي",
        "بقيت خطوات بسيطة ليصبح متجرك جاهزًا:",
        "1. أضف أول منتج",
        "2. اختر تصميمًا لمتجرك",
        "3. أضف شعار متجرك وألوانه",
      ].join("\n"),
    );
    expect(text).not.toMatch(/محفظ|شحن/);
  });

  it("one open step: singular intro, no number", () => {
    expect(message({ steps: ["identity"], now: afternoon }).split("\n").slice(2)).toEqual([
      "فاضل خطوة واحدة ومتجر حضرتك يبقى جاهز:",
      "ضيف شعار المتجر وألوانه",
    ]);
  });

  it("lists at most three steps", () => {
    const steps = ["product", "theme", "identity", "product"] as const;
    expect(message({ steps, now: afternoon }).split("\n")).toHaveLength(6);
  });

  it("a top-up in review (or an activated seller) is never asked for money", () => {
    for (const activation of ["pending", "active"] as const) {
      expect(message({ activation, offline: offline7, walletUrl: WALLET, now: afternoon })).toBe(FULL.eg);
      const withSteps = message({ activation, offline: offline7, steps: ["product"], walletUrl: WALLET, now: afternoon });
      expect(withSteps).not.toMatch(/محفظ|شحن|wallet/i);
      expect(withSteps).toContain("ضيف أول منتج");
    }
  });

  it("defaults to the current time", () => {
    expect(message({})).toMatch(/^(صباح|مساء) الخير يا فندم\n/);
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
