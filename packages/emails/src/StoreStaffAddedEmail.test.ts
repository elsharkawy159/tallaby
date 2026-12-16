import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { StoreStaffAddedEmail, storeStaffAddedSubject } from "./StoreStaffAddedEmail.js";

describe("store staff added email", () => {
  it("names the store and the role, in Arabic by default, and links the dashboard", async () => {
    const out = await render(
      createElement(StoreStaffAddedEmail, { storeName: "Nour", role: "orders", dashboardUrl: "https://dashboard.tallaby.com/" }),
    );
    expect(out).toMatch(/<html[^>]*dir="rtl"/);
    expect(out).toContain("Nour");
    expect(out).toContain("مسؤول الطلبات");
    expect(out).toContain("https://dashboard.tallaby.com/");
  });

  it("escapes the store name", async () => {
    const out = await render(
      createElement(StoreStaffAddedEmail, { locale: "en", storeName: "<b>x</b>", role: "manager", dashboardUrl: "https://dashboard.tallaby.com/" }),
    );
    expect(out).not.toContain("<b>x</b>");
    expect(out).toContain("Store manager");
  });

  it("has a subject per language", () => {
    expect(storeStaffAddedSubject("Nour")).toBe("أضافك متجر Nour إلى فريقه في طلبي");
    expect(storeStaffAddedSubject("Nour", "en")).toBe("Nour added you to its team on Tallaby");
  });
});
