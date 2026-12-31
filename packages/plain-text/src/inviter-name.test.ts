import { describe, expect, it } from "vitest";
import { inviterName } from "./index";

describe("the name of who invites, as a merchant may read it", () => {
  describe.each(["partner", "employee"] as const)("of a %s", (kind) => {
    it.each(["01012345678", "0101 234 5678", "٠١٠١٢٣٤٥٦٧٨", "٠١٠ ١٢٣٤ ٥٦٧٨", "Call 010-1234-5678", "evil.example", "https://evil.example/a", "www.shop", "me@evil.example", "", "  ", "\u200b", null])("%j is none", (name) => {
      expect(inviterName(kind, name)).toBeNull();
    });

    it("a real one is one line of at most 60 letters", () => {
      expect(inviterName(kind, " Karim \n Adel ")).toBe("Karim Adel");
      expect(inviterName(kind, "د.هدى طه")).toBe("د. هدى طه");
      expect(inviterName(kind, "a".repeat(100))).toBe(`${"a".repeat(59)}…`);
      // The email gets it from the server and asks once more.
      for (const name of ["a".repeat(100), "Dr.Ahmed", "Karim Adel"]) expect(inviterName(kind, inviterName(kind, name))).toBe(inviterName(kind, name));
    });
  });

  it.each(["Tallaby Support", "T a l l a b y", "فريق طلبي", `${"a".repeat(70)} Tallaby`])("only an employee may be %j", (name) => {
    expect(inviterName("partner", name)).toBeNull();
    expect(inviterName("employee", name)).not.toBeNull();
  });
});
