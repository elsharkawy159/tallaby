import { describe, expect, it } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { customersFilters } from "./_components/table-columns";
import { CUSTOMER_ACCOUNTS, customerCountsByAccount } from "./customers.lib";
import { parseCustomerAccount, parseCustomersParams } from "./customers.params";
import { customerAccountCondition } from "./customers.query";

const render = (condition: ReturnType<typeof customerAccountCondition>) =>
  condition && new PgDialect().sqlToQuery(condition);

describe("customers account filter", () => {
  it("shows registered customers by default", () => {
    expect(parseCustomersParams({}).account).toBe("registered");
    expect(parseCustomersParams({ search: "sara", view: "high-value" }).account).toBe("registered");
    expect(parseCustomerAccount("nonsense")).toBe("registered");
  });

  it("keeps the meaning of older links", () => {
    expect(parseCustomerAccount("registered")).toBe("registered");
    expect(parseCustomerAccount("guest")).toBe("guest");
    // The old filter could have both boxes ticked: everyone.
    expect(parseCustomerAccount("registered,guest")).toBe("all");
    expect(parseCustomerAccount(["guest", "registered"])).toBe("all");
  });

  it("reads All, however it is combined", () => {
    expect(parseCustomerAccount("all")).toBe("all");
    expect(parseCustomerAccount("all,guest")).toBe("all");
  });

  it("filters on is_guest, and not at all for everyone", () => {
    expect(render(customerAccountCondition("registered"))).toMatchObject({ sql: '"users"."is_guest" = $1', params: [false] });
    expect(render(customerAccountCondition())).toMatchObject({ params: [false] });
    expect(render(customerAccountCondition("guest"))).toMatchObject({ params: [true] });
    expect(customerAccountCondition("all")).toBeUndefined();
  });

  it("offers every value and says which one applies when the URL has none", () => {
    const account = customersFilters.find((filter) => filter.id === "account");
    expect(account).toMatchObject({ type: "select", defaultValue: parseCustomersParams({}).account });
    expect((account as { options: { value: string }[] }).options.map((option) => option.value)).toEqual([...CUSTOMER_ACCOUNTS]);
  });
});

describe("other customers params", () => {
  it("keep their names and values", () => {
    const store = "8b0c2a52-6a4e-4a3f-9f43-0f5b0d1a2c3d";
    expect(
      parseCustomersParams({
        view: "suspended",
        origin: "store,none",
        verification: "verified",
        accountStatus: "active",
        store,
        createdFrom: "2026-12-01",
        createdTo: "2026-12-02",
        sort: "totalSpent.asc",
        page: "3",
        pageSize: "50",
      }),
    ).toMatchObject({
      view: "suspended",
      origin: ["store", "none"],
      verification: ["verified"],
      accountStatus: ["active"],
      storeId: store,
      createdFrom: "2026-12-01T00:00:00.000Z",
      createdTo: "2026-12-03T00:00:00.000Z",
      sort: { id: "totalSpent", desc: false },
      limit: 50,
      offset: 100,
    });
    expect(parseCustomersParams({ view: "nope" }).view).toBe("all");
  });
});

describe("customerCountsByAccount", () => {
  const row = (is_guest: boolean, n: number) => ({
    is_guest,
    total: n,
    newToday: n,
    newThisMonth: n,
    newRecent: n,
    unverified: n,
    suspended: n,
    highValue: n,
  });

  it("keeps guests apart and adds them up under all", () => {
    const counts = customerCountsByAccount([row(true, 5), row(false, 2)]);
    expect(counts.registered.total).toBe(2);
    expect(counts.guest.highValue).toBe(5);
    expect(counts.all.newToday).toBe(7);
  });

  it("is zero with no rows", () => {
    expect(customerCountsByAccount(null).all.total).toBe(0);
    expect(customerCountsByAccount([row(false, 2)]).guest.total).toBe(0);
  });
});
