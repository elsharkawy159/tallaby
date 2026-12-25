import { z } from "zod";
import { SHOP_FILTERS_SETTINGS, type ShopFiltersSetting } from "@workspace/lib/stores/shop-filters";

/** Error keys live under `storeSettings.errors`. */
export type ShopFiltersErrorKey = "invalidInput" | "readOnly" | "notFound" | "generic";

export type ShopFiltersSaveResult = { success: true; value: ShopFiltersSetting } | { success: false; error: ShopFiltersErrorKey };

/** The one value the Products page filters card saves. */
export const shopFiltersInputSchema = z.enum(SHOP_FILTERS_SETTINGS);
