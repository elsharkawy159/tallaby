import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CustomerField } from "@workspace/lib/products/customer-fields";

vi.mock("next-intl", () => ({ useLocale: () => "en", useTranslations: () => (key: string) => key }));
vi.mock("@/actions/customer-upload", () => ({ createCustomerUploadUrl: vi.fn() }));
vi.mock("@/lib/currency-label.client", () => ({ useCurrencyLabel: () => "EGP" }));
vi.mock("@/components/shared/image-with-fallback", () => ({ ImageWithFallback: () => null }));
vi.mock("@/components/product-page/product-page-provider.client", () => ({ useProductPage: () => { throw new Error("outside a product page"); } }));

const { CrossSellInputsDialog } = await import("./cross-sell-inputs-dialog.client");

const label = (en: string) => ({ ar: en, en });
const fields: CustomerField[] = [
  { id: "name", type: "text", label: label("Name to print"), required: true, extraPrice: null, maxLength: 20 },
  { id: "photo", type: "image", label: label("Your photo"), required: true, extraPrice: 10, maxFiles: 1 },
  { id: "size", type: "choice", label: label("Frame"), required: false, options: [{ id: "a", label: label("Wood"), extraPrice: null }, { id: "b", label: label("Metal"), extraPrice: null }] },
];

describe("CrossSellInputsDialog", () => {
  it("asks for every field of the offered product, outside its product page", () => {
    const html = renderToStaticMarkup(
      <CrossSellInputsDialog productId="p2" title="Mug" image={null} fields={fields} price={(extras) => `${extras}`} pending={false} onAdd={async () => ({ added: true, refused: [] })} onClose={() => {}} />,
    );
    for (const text of ["Name to print", "Your photo", "Frame", "Wood", "addToCart"]) expect(html).toContain(text);
    expect(html).toContain('type="file"');
    // Its own ids: the main product's form can be on the same page.
    expect(html).toContain('id="cross-sell-p2-name"');
    expect(html).not.toContain('id="customer-field-');
  });
});
