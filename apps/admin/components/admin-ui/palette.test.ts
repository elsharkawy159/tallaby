import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Fixed palette classes (`bg-green-100`, `text-red-600`) ignore dark mode, so
 * the admin uses theme tokens (docs/admin-design.md). Files that still have them
 * are listed here. The list only gets shorter: clean a file, delete its line,
 * and never add one.
 */
const STILL_TO_CLEAN = [
  "app/(dashboard)/_components/cards/metric-card.tsx",
  "app/(dashboard)/_components/entity/entity-avatar.tsx",
  "app/(dashboard)/_components/entity/entity-chip.tsx",
  "app/(dashboard)/_components/entity/platform-fee.chunks.tsx",
  "app/(dashboard)/_components/entity/role-badges.tsx",
  "app/(dashboard)/_components/entity/store-card.tsx",
  "app/(dashboard)/_components/entity/store-site-link.tsx",
  "app/(dashboard)/_components/souq/souq-admin.data.tsx",
  "app/(dashboard)/ad-requests/ad-requests-table.tsx",
  "app/(dashboard)/affiliate/[id]/_components/commission-ledger.tsx",
  "app/(dashboard)/affiliate/_components/table-columns.tsx",
  "app/(dashboard)/ai-usage/ai-usage.chunks.tsx",
  "app/(dashboard)/billing/page.tsx",
  "app/(dashboard)/brands/_components/table-columns.tsx",
  "app/(dashboard)/brands/brands.client.tsx",
  "app/(dashboard)/categories/_components/category-delete-dialog.tsx",
  "app/(dashboard)/categories/_components/columns.tsx",
  "app/(dashboard)/customers/[id]/customer-profile.client.tsx",
  "app/(dashboard)/customers/[id]/customer-profile.data.tsx",
  "app/(dashboard)/customers/_components/customer-quick-view-dialog.tsx",
  "app/(dashboard)/customers/_components/table-columns.tsx",
  "app/(dashboard)/domains/page.tsx",
  "app/(dashboard)/fulfillment/fulfillment.lib.ts",
  "app/(dashboard)/mate-questions/page.tsx",
  "app/(dashboard)/orders/[id]/edit/order-edit.client.tsx",
  "app/(dashboard)/orders/[id]/invoice/arabic-invoice.lib.ts",
  "app/(dashboard)/orders/[id]/invoice/arabic-invoice.tsx",
  "app/(dashboard)/orders/[id]/order-detail.client.tsx",
  "app/(dashboard)/orders/_components/table-columns.tsx",
  "app/(dashboard)/orders/orders.chunks.tsx",
  "app/(dashboard)/orders/orders.data.tsx",
  "app/(dashboard)/orders/orders.lib.ts",
  "app/(dashboard)/payments/page.tsx",
  "app/(dashboard)/pending-carts/_components/cart-quick-view-dialog.tsx",
  "app/(dashboard)/pending-carts/_components/table-columns.tsx",
  "app/(dashboard)/pending-carts/pending-carts.data.tsx",
  "app/(dashboard)/products/[productId]/product-ai-prompts.data.tsx",
  "app/(dashboard)/products/[productId]/product-detail.data.tsx",
  "app/(dashboard)/products/_components/form.tsx",
  "app/(dashboard)/products/_components/product-form/main-sections.tsx",
  "app/(dashboard)/products/_components/product-form/sidebar-panels.tsx",
  "app/(dashboard)/products/_components/product-inventory-table.tsx",
  "app/(dashboard)/products/_components/product-reviews-table.tsx",
  "app/(dashboard)/products/_components/product-status-actions.client.tsx",
  "app/(dashboard)/products/_components/product-variants-table.tsx",
  "app/(dashboard)/products/_components/table-columns.tsx",
  "app/(dashboard)/products/products.client.tsx",
  "app/(dashboard)/products/products.data.tsx",
  "app/(dashboard)/roadmap/roadmap-admin.client.tsx",
  "app/(dashboard)/sellers/[id]/seller-account.client.tsx",
  "app/(dashboard)/sellers/[id]/seller-admin.chunks.tsx",
  "app/(dashboard)/sellers/[id]/seller-admin.lib.ts",
  "app/(dashboard)/sellers/[id]/seller-detail.client.tsx",
  "app/(dashboard)/sellers/[id]/seller-stores.client.tsx",
  "app/(dashboard)/sellers/[id]/seller-wallet.client.tsx",
  "app/(dashboard)/sellers/_components/table-columns.tsx",
  "app/(dashboard)/sellers/page.tsx",
  "app/(dashboard)/sellers/sellers.chunks.tsx",
  "app/(dashboard)/sellers/sellers.lib.ts",
  "app/(dashboard)/sellers/sellers.skeleton.tsx",
  "app/(dashboard)/settings/page.tsx",
  "app/(dashboard)/shipping/page.tsx",
  "app/(dashboard)/stores/[storeId]/products/store-products.client.tsx",
  "app/(dashboard)/stores/[storeId]/site-settings.client.tsx",
  "app/(dashboard)/system/page.tsx",
  "app/(dashboard)/tallaby-pay/tallaby-pay.ui.tsx",
  "app/(dashboard)/wallets/_components/store-wallet-columns.tsx",
  "app/(dashboard)/wallets/_components/table-columns.tsx",
  "app/(dashboard)/wallets/sellers/[sellerId]/page.tsx",
  "app/(dashboard)/wallets/sellers/[sellerId]/seller-wallet-overview.tsx",
  "app/(dashboard)/wallets/store-wallet-actions.client.tsx",
  "app/(dashboard)/wallets/store-wallets.chunks.tsx",
  "app/(dashboard)/wallets/store-wallets.lib.ts",
  "app/(dashboard)/wallets/wallets.chunks.tsx",
  "app/(dashboard)/whatsapp/page.tsx",
  "app/login/login.client.tsx",
  "components/cards/stats-card.tsx",
  "components/forms/form-field.tsx",
  "components/forms/image-upload.tsx",
];

const PALETTE =
  /(?<![\w-])(?:bg|text|border|ring|outline|fill|stroke|from|via|to|divide|decoration|shadow|accent|caret|placeholder)-(?:[xytrblse]-)?(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(?!\d)/;

const ROOT = path.resolve(__dirname, "../..");
const FOLDERS = ["app", "components", "lib", "actions", "providers"];

function sources(folder: string): string[] {
  return readdirSync(path.join(ROOT, folder), { recursive: true, encoding: "utf8" })
    .map((file) => `${folder}/${file.replaceAll("\\", "/")}`)
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file));
}

describe("theme tokens only", () => {
  const files = FOLDERS.flatMap(sources);
  const offending = files.filter((file) => PALETTE.test(readFileSync(path.join(ROOT, file), "utf8")));

  it("finds the classes it looks for", () => {
    for (const text of ["bg-green-100", "dark:hover:text-red-600", "border-s-amber-300", "bg-sky-500/20"]) expect(text).toMatch(PALETTE);
    for (const text of ["bg-primary-soft", "text-muted-foreground", "border-2", "bg-chart-1"]) expect(text).not.toMatch(PALETTE);
  });

  it("no other file uses fixed palette classes", () => {
    expect(offending.filter((file) => !STILL_TO_CLEAN.includes(file))).toEqual([]);
  });

  it("the list holds no file that is already clean or gone", () => {
    expect(STILL_TO_CLEAN.filter((file) => !offending.includes(file))).toEqual([]);
  });
});
