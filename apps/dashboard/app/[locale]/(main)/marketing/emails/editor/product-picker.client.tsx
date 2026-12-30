"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ImageIcon, Plus, X } from "lucide-react";
import type { CampaignProductOption } from "@workspace/lib/email-campaigns/server";
import { SortableList } from "@/components/form/sortable-list.client";
import { RemoteImage } from "@/components/media/remote-image";
import { ChoiceCheck, IconButton, Modal, SellerButton, TextInput } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

const SHOWN = 60;

export function ProductThumb({ product, className }: { product: CampaignProductOption | undefined; className?: string }) {
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-(--s-fill) text-(--s-subtle)", className)}>
      {product?.image ? <RemoteImage src={product.image} alt="" fill sizes="160px" className="object-cover" /> : <ImageIcon className="size-4" aria-hidden />}
    </span>
  );
}

/** The products of one block: a list to sort by Drag & Drop, and a dialog with pictures to pick from. */
export function ProductPicker({
  id,
  products,
  value,
  max,
  onChange,
}: {
  id: string;
  products: CampaignProductOption[];
  value: string[];
  /** What this block may hold: the email's limit less the other blocks. */
  max: number;
  onChange: (ids: string[]) => void;
}) {
  const t = useTranslations("emailCampaigns.editor.products");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? products.filter((product) => product.title.toLowerCase().includes(q)) : products).slice(0, SHOWN);
  }, [products, query]);
  const remove = (productId: string) => onChange(value.filter((other) => other !== productId));

  if (!products.length) return <p className="text-xs text-(--s-faint)">{t("none")}</p>;
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <SortableList
          id={`email-products-${id}`}
          className="gap-1.5"
          items={value}
          getId={(productId) => productId}
          handleLabel={(productId) => t("drag", { product: byId.get(productId)?.title ?? "" })}
          onReorder={onChange}
          renderItem={(productId, _index, { isDragging, handle }) => (
            <div className={cn("flex items-center gap-2 rounded-xl border border-(--s-line) bg-(--s-surface) p-1.5", isDragging && "shadow-lg")}>
              {handle}
              <ProductThumb product={byId.get(productId)} className="size-10" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-(--s-text)">{byId.get(productId)?.title ?? t("gone")}</span>
              <IconButton aria-label={t("remove", { product: byId.get(productId)?.title ?? "" })} onClick={() => remove(productId)}>
                <X aria-hidden />
              </IconButton>
            </div>
          )}
        />
      )}
      <SellerButton type="button" size="sm" variant="outline" className="self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        {t("choose")}
      </SellerButton>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={t("title")}
        description={t("count", { count: value.length, max })}
        width={720}
        className="max-h-[90dvh]"
        footer={
          <SellerButton type="button" onClick={() => setOpen(false)}>
            {t("done")}
          </SellerButton>
        }
      >
        <TextInput type="search" className="shrink-0" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} />
        {shown.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-(--s-muted)">{t("noResults")}</p>
        ) : (
          <ul className="-m-1 grid min-h-0 grid-cols-2 gap-2.5 overflow-y-auto p-1 min-[480px]:grid-cols-3 sm:grid-cols-4">
            {shown.map((product) => {
              const on = value.includes(product.id);
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={!on && value.length >= max}
                    onClick={() => (on ? remove(product.id) : onChange([...value, product.id]))}
                    className="relative flex h-full w-full cursor-pointer flex-col gap-1.5 rounded-xl border-[1.5px] border-(--s-field) bg-(--s-surface) p-1.5 text-start outline-none transition-colors duration-150 hover:border-(--s-outline) focus-visible:border-(--s-primary) focus-visible:shadow-[0_0_0_4px_var(--s-focus-soft)] disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-(--s-primary) aria-pressed:bg-(--s-tint)"
                  >
                    <ProductThumb product={product} className="aspect-square w-full" />
                    <span className="line-clamp-2 px-0.5 text-xs leading-[1.6] font-semibold text-(--s-text)">{product.title}</span>
                    <ChoiceCheck selected={on} className="end-2.5 top-2.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    </div>
  );
}
