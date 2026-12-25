import { BadgeCheck, ShoppingBag, Star, Store } from "lucide-react";
import { getAdminBrands } from "@/actions/brands-list";
import { LoadError, StatCard, StatGrid, percent } from "@/components/admin-ui";
import { BrandsTable } from "./brands.client";
import { parseBrandsParams } from "./brands.params";
import type { Brand, BrandsPageProps } from "./brands.types";

/** The numbers count every brand, whatever the filters. */
export async function BrandsData({ searchParams }: BrandsPageProps) {
  const result = await getAdminBrands(parseBrandsParams(await searchParams));
  if (!result.success) return <LoadError message="The brands could not be loaded." />;
  const { stats } = result;

  return (
    <>
      <StatGrid>
        <StatCard label="Brands" value={stats.total} icon={ShoppingBag} hint="All brands" />
        <StatCard
          label="Verified"
          value={stats.verified}
          icon={BadgeCheck}
          href="/brands?verification=verified"
          hint={`${percent(stats.verified, stats.total)} of all brands`}
        />
        <StatCard label="Official" value={stats.official} icon={Store} href="/brands?official=official" hint="Official partners" />
        <StatCard
          label="Average rating"
          value={stats.avgRating > 0 ? stats.avgRating.toFixed(1) : "—"}
          icon={Star}
          hint="Across brands with a rating"
        />
      </StatGrid>
      <BrandsTable brands={result.data as Brand[]} totalCount={result.totalCount} />
    </>
  );
}
