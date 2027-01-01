import { describe, expect, it } from "vitest";
import { parseWebsite } from "./website.lib";

describe("parseWebsite", () => {
  it.each([
    ["noor.example-shop.com", "https://noor.example-shop.com/", "noor.example-shop.com"],
    ["  https://WWW.Noor.com/ar/shop?x=1#top ", "https://www.noor.com/", "noor.com"],
    ["http://noor.com.eg.", "http://noor.com.eg/", "noor.com.eg"],
    ["متجر.مصر", "https://xn--pgbt9c.xn--wgbh1c/", "xn--pgbt9c.xn--wgbh1c"],
    ["shop.myshopify.com", "https://shop.myshopify.com/", "shop.myshopify.com"],
    ["mynoon.com", "https://mynoon.com/", "mynoon.com"],
  ])("reads %s", (text, url, host) => expect(parseWebsite(text)).toMatchObject({ ok: true, host: text === "متجر.مصر" ? expect.stringMatching(/^xn--/) : host, url: text === "متجر.مصر" ? expect.stringMatching(/^https:\/\/xn--/) : url }));

  it.each(["", "noor", "localhost", "https://127.0.0.1/", "http://[::1]/", "http://2130706433/", "https://noor.com:8443", "https://a:b@noor.com", "ftp://noor.com", "javascript:alert(1)", "printer.local", "db.internal", "noor .com"])("refuses %s", (text) => expect(parseWebsite(text)).toEqual({ ok: false, error: "invalid" }));

  it.each(["noor.mytallaby.com", "tallaby.com", "https://chat.tallaby.com"])("sends %s to the app", (text) => expect(parseWebsite(text)).toEqual({ ok: false, error: "tallaby_store" }));

  it.each(["facebook.com/noor", "m.facebook.com", "https://www.instagram.com/noor", "amazon.eg", "www.amazon.com", "eg.jumia.com", "jumia.com.eg", "wa.me/2010"])("says %s is not a store of its own", (text) => expect(parseWebsite(text)).toEqual({ ok: false, error: "not_a_store" }));
});
