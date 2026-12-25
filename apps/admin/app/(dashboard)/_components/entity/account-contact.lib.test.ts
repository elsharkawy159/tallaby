import { describe, expect, it } from "vitest";
import { contactLines } from "./account-contact.lib";

describe("contactLines", () => {
  it("shows one line when support and owner are the same number written two ways", () => {
    expect(contactLines({ supportPhone: "+20 101 234 5678", ownerPhone: "01012345678", supportEmail: "A@x.com", ownerEmail: "a@x.com" })).toEqual({
      phones: [{ value: "+20 101 234 5678", owner: null }],
      emails: [{ value: "A@x.com", owner: null }],
    });
  });

  it("names whose it is when they differ, support first", () => {
    expect(contactLines({ supportPhone: "01012345678", ownerPhone: "01112345678" }).phones).toEqual([
      { value: "01012345678", owner: "Support" },
      { value: "01112345678", owner: "Owner" },
    ]);
  });

  it("falls back to the owner's and skips empty or made-up values", () => {
    expect(contactLines({ supportPhone: " ", ownerPhone: "01112345678", supportEmail: "guest-1@temp.local", ownerEmail: null })).toEqual({
      phones: [{ value: "01112345678", owner: null }],
      emails: [],
    });
  });
});
