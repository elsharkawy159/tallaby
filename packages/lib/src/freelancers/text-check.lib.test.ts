import { describe, expect, it } from "vitest";
import { checkTalentFields, checkTalentText } from "./text-check.lib";

const kind = (text: string, words?: string[]) => checkTalentText(text, words)?.kind ?? null;

describe("checkTalentText", () => {
  it.each([
    "01012345678",
    "call me 010 1234 5678 now",
    "+20 10 1234 5678",
    "0020 101 234 5678",
    "201012345678",
    "٠١٠١٢٣٤٥٦٧٨",
    "0 1 0-1 2 3 4 5 6 7 8",
    "010.1234.5678",
    "السعر 500 01012345678",
    "رقمي 010\u200b1234\u200f5678",
    "٠١٠ـ١٢٣٤ـ٥٦٧٨",
    "صفر واحد صفر واحد اتنين تلاتة اربعة خمسة ستة سبعة تمانية",
    "zero one zero one two three four five six seven eight",
    "صفر 1 صفر 1 2 3 4 5 6 7 8",
    "+966 50 123 4567",
    "0501234567",
    "1️⃣ +20 1012345678",
  ])("finds the phone number in %j", (text) => expect(kind(text)).toBe("phone"));

  it.each(["name@mail.com", "write to Name.Two@Mail.co", "name at mail dot com", "نيم آت جيميل دوت كوم", "ahmed at gmail", "name (at) mail (dot) com"])("finds the email in %j", (text) =>
    expect(kind(text)).toBe("email"),
  );

  it.each(["wa.me/2010", "t.me/ahmed", "https://example.org/x", "www.example.zz", "see mysite.com", "mysite.comللتواصل", "MYSITE.COM", "mysite dot com", "http://tallaby.com.evil.net", "nottallaby.com", "bit.ly/abc"])(
    "finds the link in %j",
    (text) => expect(kind(text)).toBe("link"),
  );

  it.each(["instagram @ahmed_ads", "@ahmed.ads on insta", "تليجرام: @ahmed_ads"])("finds the user name in %j", (text) => expect(kind(text)).toBe("handle"));

  it.each(["what the fuck", "FUUUUCK", "fuсk", "يا شرموطة", "والشرموط", "شـرمـوط", "ابن الكلب"])("finds the bad word in %j", (text) => expect(kind(text)).toBe("word"));

  it.each([
    "budget 10,000,000 EGP",
    "1080x1920",
    "order #20261229",
    "from 01/12/2026 to 15/12/2026",
    "01/12/2026 - 15/12/2026",
    "من ٠١/١٢/٢٠٢٦ إلى ١٥/١٢/٢٠٢٦",
    "2026-12-01 2026-12-15",
    "I ran ads on WhatsApp and Facebook",
    "أدرت إعلانات واتساب وفيسبوك",
    "sizes 10 12 14 16 18 20 22",
    "2010 2011 2012 2013",
    "1,050 100 200 300",
    "5,000 - 10,000 - 20,000",
    "1,000,000,000,000",
    "one two three posts a week",
    "Node.js, Next.js and ASP.NET",
    "tallaby.com and store.tallaby.com",
    "https://tallaby.com/join",
    "I design your store.Online ads too",
    "Working @ night, 24/7",
    "price 0.5 1.25 100 200",
    "بكسل ميتا وتصميم بوكس",
    "تصوير منتجات الحيوانات الأليفة والكلاب",
    "Scunthorpe assistant",
    "أسماء: أليكس ونيك",
    "",
  ])("lets %j pass", (text) => expect(checkTalentText(text)).toBeNull());

  it("shows the exact part, as it was typed", () => {
    expect(checkTalentText("Hello, كلمني على ٠١٠ ١٢٣٤ ٥٦٧٨ اليوم")).toEqual({ kind: "phone", match: "٠١٠ ١٢٣٤ ٥٦٧٨" });
    expect(checkTalentText("Go to MySite.com/me now")).toEqual({ kind: "link", match: "MySite.com/me" });
    expect(checkTalentText("oh FUUUCK that")).toEqual({ kind: "word", match: "FUUUCK" });
  });

  it("adds Admin's own words, one or several, in any spelling of alef", () => {
    expect(kind("هذا منتج إسمه مقلد", ["مقلد"])).toBe("word");
    expect(kind("ده تقليد أول جدا", ["تقليد اول"])).toBe("word");
    expect(kind("مقلدون", ["مقلد", "  "])).toBeNull();
  });

  it("answers quickly on the longest texts", () => {
    const start = performance.now();
    for (const text of ["a.".repeat(4000), "0 1 ".repeat(2000), "a".repeat(8000), "صفر ".repeat(2000), "@".repeat(8000), "a-".repeat(4000)]) checkTalentText(text);
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe("checkTalentFields", () => {
  it("names the first field that fails, lists included", () => {
    expect(checkTalentFields({ title: "Logo design", skills: ["Figma", "010 1234 5678"] })).toEqual({ field: "skills", kind: "phone", match: "010 1234 5678" });
    expect(checkTalentFields({ title: "Logo design", skills: ["Figma", "Photoshop"], bio: null })).toBeNull();
  });
});
