import { describe, expect, it } from "vitest";
import { contact } from "./contact";
import { contactPage } from "./contact-page";
import { footerSection } from "./footer";

/** The store's address (Store settings › General) in the kit's contact parts (F-192). */
describe("store address", () => {
  it.each([
    ["contact", contact()],
    ["contact page", contactPage()],
  ])("%s: the section's own address wins over the store's", (_name, section) => {
    expect(section.markup).toMatch(/assign address = (section\.settings|s)\.address \| default: shop\.address/);
    expect(section.markup).not.toContain("{{ s.address }}");
  });

  it("the footer shows it only when the store has one", () => {
    expect(footerSection("columns").markup).toContain("{%- if shop.address -%}");
  });

  it("Classic keeps its own markup", () => {
    expect(contact({ storeAddress: false }).markup).not.toContain("shop.address");
  });
});
