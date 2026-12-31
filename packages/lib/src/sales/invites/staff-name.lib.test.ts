import { describe, expect, it } from "vitest";
import { looksLikeStaff, partnerName } from "./staff-name.lib";

describe("a partner's name that says Tallaby", () => {
  it.each([
    "Tallaby Support", "TALLABY", "tallaby.com", "Ta\u200bllaby", "T\u00adallaby", "T a l l a b y", "T.a.l-l_a b y", "Karim from tallaby",
    // Full-width, bold, accents, small capitals.
    "Ｔａｌｌａｂｙ", "𝐓𝐚𝐥𝐥𝐚𝐛𝐲", "Tāllàbý", "ᴛᴀʟʟᴀʙʏ",
    // Cyrillic, Greek, digits and other letters that look the same.
    "Tаllаbу", "ТАLLАВУ", "Ταllαbγ", "Ta11aby", "TaIIaby", "Ta||aby", "T4ll4by", "Tallɑby",
    "طلبي", "فريق طلبي", "طـلـبـي", "طَلَبِي", "طلبى", "طلبی", "ط ل ب ي", "طل\u200fبي", "ﻃﻠﺒﻲ", "دعم طلبي",
    "طل بي", "طلب ي", "طلب يـ", "طلب ي\u200f", "فريقطلبي", "لطلبي", "طل المطلب بي",
    "Tałłaby", "Taƚƚaby", "Taɫɫaby", "TΛLLΛBY", "🅃🄰🄻🄻🄰🄱🅈", "🆃🅰🅻🅻🅰🅱🆈", "🅣🅐🅛🅛🅐🅑🅨", "Tal\u3164laby",
  ])("%s", (name) => {
    expect(looksLikeStaff(name)).toBe(true);
    expect(partnerName(name)).toBeNull();
  });

  it.each(["Karim Adel", "Sally Taylor", "Talal Bayoumi", "كريم عادل", "طالب بدوي", "Library Tally", "Юрий Табаков", "د. هدى طه", "",
    "عبد المطلب يوسف", "عبدالمطلب ياسر", "مطلب يحيى", "محمد طلب يوسف", "طلب ياسين", "أحمد المطلبي", "مُطلبي"])("not %s", (name) => {
    expect(looksLikeStaff(name)).toBe(false);
  });

  it("another name stays as it was typed", () => expect(partnerName("Karim  Adel")).toBe("Karim  Adel"));
});
