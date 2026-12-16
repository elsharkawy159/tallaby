import { describe, expect, it } from "vitest";
import { isTallabyUrl, MATE_ANSWER_MAX, sanitizeMateAnswer } from "./mate-answer.lib";

describe("isTallabyUrl", () => {
  it("allows https tallaby.com and its subdomains only", () => {
    expect(isTallabyUrl("https://tallaby.com/pricing")).toBe(true);
    expect(isTallabyUrl("https://docs.tallaby.com/ar/x")).toBe(true);
    expect(isTallabyUrl("https://glow.mytallaby.com/products/x")).toBe(true);
    expect(isTallabyUrl("https://notmytallaby.com")).toBe(false);
    expect(isTallabyUrl("http://tallaby.com")).toBe(false);
    expect(isTallabyUrl("https://tallaby.com.evil.io")).toBe(false);
    expect(isTallabyUrl("https://eviltallaby.com")).toBe(false);
    expect(isTallabyUrl("https://user:pw@tallaby.com")).toBe(false);
    expect(isTallabyUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("sanitizeMateAnswer", () => {
  it("keeps plain answers with numbered steps and bold", () => {
    const text = "To add a coupon:\n\n1. Open **Coupons**.\n2. Press **Add coupon**.";
    expect(sanitizeMateAnswer(text)).toBe(text);
  });

  it("strips HTML, scripts and images", () => {
    expect(sanitizeMateAnswer('Hi <script>alert("x")</script><b>there</b><img src=x onerror=alert(1)>')).toBe("Hi there");
    expect(sanitizeMateAnswer("Look ![logo](https://evil.io/x.png) here")).toBe("Look  here");
    expect(sanitizeMateAnswer("a <!-- hidden --> b")).toBe("a  b");
  });

  it("keeps the text of foreign links and drops raw foreign URLs", () => {
    expect(sanitizeMateAnswer("Read [the guide](https://evil.io/phish).")).toBe("Read the guide.");
    expect(sanitizeMateAnswer("Click [here](javascript:alert(1))")).toBe("Click here)");
    expect(sanitizeMateAnswer("Go to https://evil.io/login now")).toBe("Go to  now");
    expect(sanitizeMateAnswer("Or <https://evil.io> or www.evil.io/x")).toBe("Or  or");
    expect(sanitizeMateAnswer("Mail data:text/html;base64,AAAA")).toBe("Mail");
  });

  it("keeps tallaby.com links", () => {
    expect(sanitizeMateAnswer("See [docs](https://docs.tallaby.com/marketing/coupons).")).toBe("See [docs](https://docs.tallaby.com/marketing/coupons).");
    expect(sanitizeMateAnswer("See https://tallaby.com/pricing")).toBe("See https://tallaby.com/pricing");
  });

  it("removes hidden characters and collapses blank lines", () => {
    expect(sanitizeMateAnswer("a​‮b\n\n\n\n\nc  \r\n")).toBe("ab\n\nc");
  });

  it("caps long answers at a sentence end", () => {
    const sentence = "This is one sentence of the answer. ";
    const long = sentence.repeat(60);
    const out = sanitizeMateAnswer(long);
    expect(out.length).toBeLessThanOrEqual(MATE_ANSWER_MAX);
    expect(out.endsWith(".")).toBe(true);
    const words = "word ".repeat(400);
    const cut = sanitizeMateAnswer(words);
    expect(cut.length).toBeLessThanOrEqual(MATE_ANSWER_MAX);
    expect(cut.endsWith("…")).toBe(true);
  });

  it("drops a leading self-label in any form", () => {
    const body = "Coupons are in **Marketing tools › Coupons**.";
    for (const label of ["Tallaby Mate: ", "**Tallaby Mate:** ", "**Tallaby Mate**: ", "tallaby mate : ", "Mate: ", "Mate — ", "«Tallaby Mate:» ", "Tallaby Mate:\n\n", "طلبي ميت: "]) {
      expect(sanitizeMateAnswer(`${label}${body}`), JSON.stringify(label)).toBe(body);
    }
    expect(sanitizeMateAnswer("**Tallaby Mate:** الكوبونات في **أدوات التسويق**.")).toBe("الكوبونات في **أدوات التسويق**.");
  });

  it("keeps the name when it is part of the sentence, and a label with nothing after it", () => {
    expect(sanitizeMateAnswer("Tallaby Mate can't change your store.")).toBe("Tallaby Mate can't change your store.");
    expect(sanitizeMateAnswer("To ask Tallaby Mate: open the panel.")).toBe("To ask Tallaby Mate: open the panel.");
    expect(sanitizeMateAnswer("Tallaby Mate:")).toBe("Tallaby Mate:");
  });

  it("returns an empty string for non-text", () => {
    expect(sanitizeMateAnswer(undefined as unknown as string)).toBe("");
  });
});
