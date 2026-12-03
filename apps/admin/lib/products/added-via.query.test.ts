import { describe, expect, it } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { addedViaCondition, productAddedVia } from "./added-via.query";
import { ADDED_VIA_LABELS } from "@/app/(dashboard)/products/products.lib";
import { getProductsFilters } from "@/app/(dashboard)/products/_components/table-columns";
import { parseProductsParams } from "@/app/(dashboard)/products/products.params";

const render = (query: NonNullable<ReturnType<typeof addedViaCondition>>) => new PgDialect().sqlToQuery(query);
const shown = render(productAddedVia).sql;
const options = { categories: [], brands: [], sellers: [] };
const filterIds = (showAi: boolean) => getProductsFilters(options, showAi).map((filter) => filter.id);

describe("Admin products: added via", () => {
  it("filters on exactly what the column shows", () => {
    expect(render(addedViaCondition(["file", "url"])!)).toMatchObject({ sql: `(${shown} in ($1, $2))`, params: ["url", "file"] });
    expect(render(addedViaCondition(["ai", "unknown"])!).sql).toBe(`(${shown} in ($1) or ${shown} is null)`);
    expect(render(addedViaCondition(["unknown"])!).sql).toBe(`(${shown} is null)`);
  });

  it("drops junk from the URL", () => {
    expect(addedViaCondition([])).toBeNull();
    expect(addedViaCondition(["'; drop table products", "AI"])).toBeNull();
    expect(parseProductsParams({ via: "ai,file" }).via).toEqual(["ai", "file"]);
  });

  it("the recorded method wins over what an older product's row shows", () => {
    expect(shown.startsWith('coalesce("products"."added_via", case')).toBe(true);
  });

  it("offers every method and Not recorded, and the AI filter only when its link was used", () => {
    const via = getProductsFilters(options, false).find((filter) => filter.id === "via");
    expect(via).toMatchObject({ title: "Added via" });
    expect((via as { options: { label: string }[] }).options.map((option) => option.label)).toEqual([...Object.values(ADDED_VIA_LABELS), "Not recorded"]);
    expect(filterIds(false)).not.toContain("ai");
    expect(filterIds(true)).toContain("ai");
  });
});
