"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import type { CustomerField, CustomerInputError, CustomerInputValue } from "@workspace/lib/products/customer-fields";
import { CustomerFields } from "@/components/product-page/customer-fields-form.client";
import { useCustomerInputs } from "@/components/product-page/customer-inputs.client";
import { ImageWithFallback } from "@/components/shared/image-with-fallback";
import { cn } from "@/lib/utils";

/**
 * Asks for the offered product's "Customer requirements" (F-91) before it goes
 * in the cart, so a cross-sell offer never fails for missing details. Opens as
 * soon as it is mounted; loaded only when a shopper adds such an offer. A
 * native <dialog>, a bottom sheet on phones (as the size finder). It can sit
 * inside the cart sheet, so Esc and drags stop here, and problems show inside it:
 * a toast would be behind it.
 */
export function CrossSellInputsDialog({
  productId,
  title,
  image,
  fields,
  price,
  pending,
  onAdd,
  onClose,
}: {
  productId: string;
  title: string;
  image: string | null;
  fields: CustomerField[];
  /** The offer's price with the extras of what is filled so far. */
  price: (extrasPiastres: number) => string;
  pending: boolean;
  /** Adds the offer, and says which fields the server refused when it fails. */
  onAdd: (inputs: CustomerInputValue[]) => Promise<{ added: boolean; refused: CustomerInputError[] }>;
  onClose: () => void;
}) {
  const t = useTranslations("customerFields");
  const tOffer = useTranslations("storefront.crossSell");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const customer = useCustomerInputs(fields, { scope: `cross-sell-${productId}`, notify: setProblem });

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    const stop = (event: Event) => event.stopPropagation();
    // The browser still closes this dialog; the cart sheet under it never hears the key.
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && event.stopPropagation();
    window.addEventListener("keydown", onKeyDown, true);
    element.addEventListener("touchstart", stop, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      element.removeEventListener("touchstart", stop);
    };
  }, []);

  const submit = async () => {
    const inputs = customer.collect();
    if (!inputs) return;
    setProblem(null);
    const { added, refused } = await onAdd(inputs);
    if (added) return;
    if (refused.length) customer.setErrors(refused);
    else setProblem(tOffer("failed"));
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className={cn(
        "m-auto w-[min(100%-32px,480px)] max-w-none overflow-visible bg-transparent p-0 text-(--sf-ink,inherit) backdrop:bg-black/45",
        "max-sm:mb-0 max-sm:w-full",
        "open:motion-safe:animate-in open:motion-safe:fade-in-0 max-sm:open:motion-safe:slide-in-from-bottom-8",
      )}
    >
      <div className="flex max-h-[min(88dvh,720px)] flex-col overflow-hidden rounded-[calc(var(--sf-radius,12px)+8px)] bg-(--sf-paper,#fff) max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)]">
        <header className="flex items-center gap-3 border-b border-(--sf-line,#e5e7eb) px-5 py-4">
          <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-(--sf-shelf,#f3f4f6)">
            <ImageWithFallback src={image ?? ""} alt="" fill sizes="56px" className="object-contain p-1" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} dir="auto" className="line-clamp-2 text-base font-bold leading-snug">
              {title}
            </h2>
            <p className="text-sm font-semibold" aria-live="polite">
              {price(customer.extrasPiastres)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={tOffer("close")}
            className="-me-1.5 grid size-10 shrink-0 place-items-center rounded-full bg-(--sf-shelf,#f3f4f6) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sf-brand,#111)"
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="mb-4 text-[15px] font-bold">{t("title")}</p>
          <CustomerFields productId={productId} customer={customer} />
        </div>
        <footer className="border-t border-(--sf-line,#e5e7eb) px-5 py-4">
          {problem && (
            <p role="alert" className="mb-3 text-sm font-medium text-(--destructive,#dc2626)">
              {problem}
            </p>
          )}
          <button
            type="button"
            onClick={() => void submit()}
            disabled={pending || customer.uploading}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-(--sf-radius,12px) bg-(--sf-brand,#111) px-4 text-base font-bold text-(--sf-brand-ink,#fff) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sf-ink,#111) disabled:opacity-60"
          >
            {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
            {tOffer("addToCart")}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
