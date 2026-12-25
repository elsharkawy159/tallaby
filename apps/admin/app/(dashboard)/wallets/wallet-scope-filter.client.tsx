"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ChoiceFilter } from "@/components/admin-ui/choice-filter.client";
import { resolveWalletsScope, WALLETS_SCOPE_PARAM } from "./store-wallets.params";

const OPTIONS = [
  { value: "sellers", label: "Store wallets" },
  { value: "customers", label: "Customer wallets" },
];

/** Whose wallets the page shows (`?scope=customers`). A change starts afresh: the two views share param names. */
export function WalletScopeFilter() {
  const router = useRouter();
  const scope = resolveWalletsScope(useSearchParams().get(WALLETS_SCOPE_PARAM) ?? undefined);
  return (
    <ChoiceFilter
      title="Show"
      single
      options={OPTIONS}
      defaultValue="sellers"
      selected={scope === "customers" ? [scope] : []}
      onChange={([next]) => router.push(next === "customers" ? `/wallets?${WALLETS_SCOPE_PARAM}=customers` : "/wallets")}
    />
  );
}
