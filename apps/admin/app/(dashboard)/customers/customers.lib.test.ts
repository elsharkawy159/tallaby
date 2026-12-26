import { describe, expect, it } from "vitest";
import { getCustomerContact, getCustomerDisplayName, getCustomerInitials } from "./customers.lib";

const customer = { fullName: "Sara Adel", email: "sara@example.com", isGuest: false };

describe("getCustomerDisplayName", () => {
  it("uses the account, then the address, then a real email", () => {
    const addresses = [{ fullName: "سارة عادل" }];
    expect(getCustomerDisplayName({ ...customer, addresses })).toBe("Sara Adel");
    expect(getCustomerDisplayName({ ...customer, fullName: "Unknown User", addresses })).toBe("سارة عادل");
    expect(getCustomerDisplayName({ ...customer, fullName: null })).toBe("sara@example.com");
    expect(getCustomerDisplayName({ ...customer, fullName: null, email: null })).toBe("No name");
  });

  it("never shows a guest's made-up email or placeholder name", () => {
    const guest = { fullName: "Guest User", email: "guest_1@temp.local", isGuest: true };
    expect(getCustomerDisplayName(guest)).toBe("Guest");
    expect(getCustomerDisplayName({ ...guest, addresses: [{ fullName: "منى السيد" }] })).toBe("منى السيد");
  });
});

it("shows a real email under the name, never a guest's made-up one", () => {
  expect(getCustomerContact({ email: "sara@example.com", phone: "0120", isGuest: false })).toBe("sara@example.com");
  const guest = { email: "guest_1@temp.local", phone: null, isGuest: true };
  expect(getCustomerContact({ ...guest, addresses: [{ phone: "01012345678" }] })).toBe("01012345678");
  expect(getCustomerContact(guest)).toBe("Guest");
  expect(getCustomerContact({ email: null, phone: null, isGuest: false })).toBeNull();
});

it("takes initials from the shown name", () => {
  expect(getCustomerInitials(customer)).toBe("SA");
  expect(getCustomerInitials({ ...customer, fullName: "sara" })).toBe("S");
});
