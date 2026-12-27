import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { GLOBAL_ERROR_TEXT } from "./global-error";

describe("the last-resort error page", () => {
  it("says the same words as errorPages in both message files", () => {
    expect(ar.errorPages).toMatchObject(GLOBAL_ERROR_TEXT.ar);
    expect(en.errorPages).toMatchObject(GLOBAL_ERROR_TEXT.en);
  });
});
