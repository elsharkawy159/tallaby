import { expect, it } from "vitest";
import ar from "./ar.json";
import en from "./en.json";
import siteAr from "./site/ar.json";
import siteEn from "./site/en.json";

const keys = (value: object, at = ""): string[] => Object.entries(value).flatMap(([key, text]) => (typeof text === "object" ? keys(text, `${at}${key}.`) : `${at}${key}`));

it("has every text in both languages", () => expect(keys(en)).toEqual(keys(ar)));

it("has every text of the site in both languages", () => expect(keys(siteEn)).toEqual(keys(siteAr)));
