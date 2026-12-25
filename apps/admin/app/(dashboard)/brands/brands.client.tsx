"use client";

import { useCallback, useMemo, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { updateBrandStatus } from "@/actions/brands";
import { DataTable, type DataTableFilter } from "@/components/admin-ui";
import { BrandDialog } from "./_components/brands.chunks";
import { getBrandsColumns } from "./_components/table-columns";
import { BRANDS_DEFAULT_SORT, resolveBrandsLocale } from "./brands.params";
import type { Brand } from "./brands.types";

const BRAND_FILTERS: DataTableFilter[] = [
  {
    id: "verification",
    title: "Verification",
    options: [
      { label: "Verified", value: "verified" },
      { label: "Unverified", value: "unverified" },
    ],
  },
  {
    id: "official",
    title: "Official",
    options: [
      { label: "Official", value: "official" },
      { label: "Not official", value: "not-official" },
    ],
  },
  {
    id: "language",
    title: "Language",
    options: [
      { label: "English", value: "en" },
      { label: "Arabic", value: "ar" },
    ],
  },
  // Not a filter of the rows: the language their names and descriptions show in.
  {
    id: "locale",
    title: "Names in",
    type: "select",
    defaultValue: "en",
    options: [
      { label: "English", value: "en" },
      { label: "Arabic", value: "ar" },
    ],
  },
];

const useBrandsLocale = () => resolveBrandsLocale(useSearchParams().get("locale"));

/** The page's one main action; a new brand starts in the language on show. */
export function AddBrandButton() {
  return <BrandDialog mode="create" locale={useBrandsLocale()} />;
}

export function BrandsTable({ brands, totalCount }: { brands: Brand[]; totalCount: number }) {
  const router = useRouter();
  const locale = useBrandsLocale();
  const [isRefreshing, startRefresh] = useTransition();

  const setStatus = useCallback(
    async (brandId: string, field: "isVerified" | "isOfficial", value: boolean) => {
      try {
        const result = await updateBrandStatus(brandId, { [field]: value });
        if (result.success) {
          toast.success(field === "isVerified" ? "Verification updated" : "Official status updated");
          startRefresh(() => router.refresh());
        } else {
          toast.error(result.error || "The brand could not be updated.");
        }
      } catch {
        toast.error("The brand could not be updated.");
      }
    },
    [router]
  );

  const columns = useMemo(() => getBrandsColumns({ locale, onStatusUpdate: setStatus }), [locale, setStatus]);

  return (
    <DataTable
      columns={columns}
      data={brands}
      getRowId={(brand) => brand.id}
      filterableColumns={BRAND_FILTERS}
      enableRowSelection={false}
      isLoading={isRefreshing}
      emptyMessage="No brands match these filters."
      serverSide={{
        rowCount: totalCount,
        defaultSort: BRANDS_DEFAULT_SORT,
        searchPlaceholder: "Name, slug, description or website",
      }}
    />
  );
}
