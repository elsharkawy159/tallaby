"use server";

import { getLocale } from "next-intl/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { findLabelProducts, type LabelItem } from "@/lib/labels/labels.query";

/** What the label picker lists. Null: the search failed, which isn't "no products". */
export async function searchLabelItems(storeId: string, query: string): Promise<LabelItem[] | null> {
  try {
    const access = await requireStoreOrStaff(String(storeId), "products.view");
    const found = await findLabelProducts(access, await getLocale(), String(query ?? ""));
    return found.flatMap((product) => product.items);
  } catch (error) {
    if (!isAccessError(error)) console.error("[label-printer] product search failed", (error as Error)?.name);
    return null;
  }
}
