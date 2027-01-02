import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TODO_TYPES, type TodoItem, type TodoType } from "@workspace/lib/admin";
import { TODO_TABS, describeTodo, todoHref } from "./todo.lib";

const item = (type: TodoType, data: TodoItem["data"] = {}): TodoItem => ({
  type,
  id: "i1",
  sellerId: "s1",
  sellerName: "Nour",
  storeId: "st1",
  storeName: "Nour Shop",
  subdomain: "nour",
  since: null,
  data,
});

describe("To do tabs", () => {
  it("hold every type exactly once", () => {
    expect(TODO_TABS.flatMap((tab) => [...tab.types]).sort()).toEqual([...TODO_TYPES].sort());
  });
});

describe("todoHref", () => {
  it("opens an existing page for every type", () => {
    for (const type of TODO_TYPES) {
      const [first, second] = todoHref(item(type)).split("?")[0]!.slice(1).split("/");
      const dir = path.resolve(__dirname, "..", first!);
      const own = path.join(dir, second ?? "", "page.tsx");
      const byId = ["[id]", "[sellerId]", "[productId]"].map((name) => path.join(dir, name, "page.tsx"));
      expect([own, ...(second ? byId : [])].some((file) => existsSync(file)), type).toBe(true);
    }
  });

  it("shows only the item where the page can", () => {
    expect(todoHref(item("theme_request"))).toBe("/theme-requests/i1");
    expect(todoHref(item("ad_request"))).toBe("/ad-requests?status=pending&seller=s1");
    expect(todoHref(item("domain", { domain: "a&b.com" }))).toBe("/domains?status=failed&q=a%26b.com");
    expect(todoHref(item("integration", { provider: "meta_pixel" }))).toBe("/integrations?tab=errors&provider=meta_pixel&q=nour");
  });
});

describe("describeTodo", () => {
  it("says what is waiting", () => {
    expect(describeTodo(item("top_up", { amount: "250.00", method: "instapay" }))).toBe("250 EGP by InstaPay");
    expect(describeTodo(item("pay_refund", { amount: "99.50", orderNumber: "ORD1", paidTwice: true }))).toBe("99.50 EGP to refund for order ORD1 (paid twice)");
    expect(describeTodo(item("pay_refund", { amount: "10.00", orderNumber: null }))).toBe("10 EGP to refund");
    expect(describeTodo(item("referral_payout", { amount: "600.00", partner: "Mona" }))).toBe("600 EGP to pay out");
    expect(describeTodo(item("identity_check", { source: "talent", person: "Mona" }))).toBe("Name and ID to check for Talent: Mona");
    expect(describeTodo(item("identity_check", { source: "tallaby_pay", person: null }))).toBe("Name and ID to check for Tallaby Pay");
    expect(describeTodo(item("fulfillment", { services: 1 }))).toBe("1 service asked for");
    expect(describeTodo(item("freelancer_service", { title: "Meta ads", edit: false }))).toBe("New service: Meta ads");
    expect(describeTodo(item("freelancer_service", { title: "Meta ads", edit: true }))).toBe("Edited service: Meta ads");
    expect(describeTodo(item("freelancer_report", { freelancer: "Mona" }))).toBe("Reported Mona");
    expect(describeTodo(item("talent_review", { about: "proposal" }))).toBe("Look at a refused proposal");
    expect(describeTodo(item("talent_review", { about: "job" }))).toBe("Look at a refused job");
    expect(describeTodo(item("sales_case", { kind: "request" }))).toBe("An employee asks for a merchant");
    expect(todoHref(item("sales_case", { kind: "left" }))).toBe("/sales/conflicts?kind=left");
    expect(describeTodo({ type: "sales_cleanup", data: {} })).toBe("Daily cleanup failed: personal data may still be there. Send it to the developer.");
    expect(todoHref(item("sales_cleanup"))).toBe("/system");
    expect(describeTodo(item("account_deletion", { purgeAfter: "2027-01-05T10:00:00Z" }))).toBe("Delete the account after Jan 5, 2027");
  });

  it("has a line for every type, even with nothing known about it", () => {
    for (const type of TODO_TYPES) expect(describeTodo(item(type)).trim(), type).not.toBe("");
  });
});
