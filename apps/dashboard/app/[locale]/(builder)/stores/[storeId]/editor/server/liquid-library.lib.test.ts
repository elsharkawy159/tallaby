import { describe, expect, it } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { bindLibraryForms, libraryFormKinds } from "./liquid-library.lib";

const section = (settings: Record<string, unknown>, defs = [{ id: "form", type: "form" }, { id: "title", type: "text" }]): SectionInstance =>
  ({
    id: "s1",
    sectionId: "custom-section",
    props: {},
    componentTree: [{ id: "root", type: "section", props: {}, children: [{ id: "code", type: "code", props: { schema: { settings: defs }, settings }, children: [] }] }],
  }) as unknown as SectionInstance;

const formOf = (s: SectionInstance) => (s.componentTree![0]!.children[0]!.props.settings as Record<string, unknown>).form;

describe("libraryFormKinds", () => {
  it("reads a form kind already set", () => {
    expect(libraryFormKinds(section({ form: "contact" }), "contact")).toEqual(["contact"]);
  });

  it("asks for the newsletter form when a newsletter entry's form is empty", () => {
    expect(libraryFormKinds(section({}), "newsletter")).toEqual(["newsletter"]);
    expect(libraryFormKinds(section({ form: "" }), "newsletter")).toEqual(["newsletter"]);
  });

  it("asks for nothing for an empty form outside the newsletter category, a form id, or no form setting", () => {
    expect(libraryFormKinds(section({}), "hero")).toEqual([]);
    expect(libraryFormKinds(section({ form: "7f1c2d3e-0000-4000-8000-000000000001" }), "newsletter")).toEqual([]);
    expect(libraryFormKinds(section({}, [{ id: "title", type: "text" }]), "newsletter")).toEqual([]);
  });
});

describe("bindLibraryForms", () => {
  it("puts the store's form id in the form setting", () => {
    expect(formOf(bindLibraryForms(section({}), { newsletter: "f-1" }, "newsletter"))).toBe("f-1");
    expect(formOf(bindLibraryForms(section({ form: "contact" }), { contact: "f-2" }, "contact"))).toBe("f-2");
  });

  it("leaves the section as it is when the store has no such form", () => {
    const s = section({});
    expect(bindLibraryForms(s, {}, "newsletter")).toBe(s);
  });
});
