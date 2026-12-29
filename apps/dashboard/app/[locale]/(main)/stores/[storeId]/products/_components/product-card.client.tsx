"use client";

import { Can, useCan } from "@/lib/auth/can.client";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink, ImageIcon, ImageUp, LoaderCircle, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { SellerButton } from "@/components/seller-ui";
import { Checkbox } from "@workspace/ui/components/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { getPublicUrl } from "@/lib/utils";
import { formatNumber } from "@/lib/i18n/format";
import { useAccountMoney } from "@/components/account-money.client";
import { Money } from "@/components/money";
import { ProductPublishSwitch } from "./product-publish-toggle.client";
import { useProductsHref } from "./product-store.client";
import { discountPercent, effectivePrice, stockLevel } from "./products-view.lib";
import { useProductImageDrop } from "./use-product-image-drop.client";
import type { VendorProduct } from "./vendor-products.section";

const stockStyles = {
  in: "bg-success-soft text-success",
  low: "bg-accent-soft text-accent-ink",
  out: "bg-destructive-soft text-destructive",
} as const;

export function StockBadge({
  quantity,
  trackStock,
  isBundle,
  className,
}: {
  quantity?: number | null;
  /** False: unlimited stock (0138, F-51), shown as "Unlimited". */
  trackStock?: boolean | null;
  /** A bundle (F-07f): its stock comes from its items, shown as "Bundle". */
  isBundle?: boolean | null;
  className?: string;
}) {
  const t = useTranslations("products.list.stock");
  const locale = useLocale();
  const unlimited = trackStock === false;
  const level = unlimited ? "in" : stockLevel(quantity);
  const count = formatNumber(quantity ?? 0, locale);

  return (
    <span
      className={cn(
        "inline-flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold before:size-[7px] before:rounded-full before:bg-current",
        isBundle ? "bg-(--s-fill) text-(--s-body)" : stockStyles[level],
        className
      )}
    >
      {isBundle ? t("bundle") : unlimited ? t("unlimited") : t(level, { count })}
    </span>
  );
}

export function DiscountBadge({ percent }: { percent: number }) {
  return (
    <span
      dir="ltr"
      className="inline-grid h-6 place-items-center rounded-full bg-destructive px-2.5 font-montserrat text-xs font-extrabold text-white tabular-nums dark:text-[#2b0d0d]"
    >
      -{percent}%
    </span>
  );
}

export function ProductPrice({ product }: { product: VendorProduct }) {
  const locale = useLocale();
  const { unit } = useAccountMoney();
  const discounted = discountPercent(product) > 0;

  return (
    <span className="flex flex-wrap items-baseline gap-x-1.5" dir="auto">
      <b className="font-montserrat text-(length:--s-fs-head) font-extrabold tabular-nums text-(--s-ink)">
        <Money value={effectivePrice(product)} locale={locale} unit={unit} />
      </b>
      {discounted && (
        <s className="font-montserrat text-[12.5px] font-medium tabular-nums text-(--s-faint)">
          <Money value={product.basePrice} locale={locale} unit={unit} />
        </s>
      )}
    </span>
  );
}

export function ProductActionsMenu({
  product,
  onDelete,
}: {
  product: VendorProduct;
  onDelete: (product: VendorProduct) => void;
}) {
  const t = useTranslations("products.list");
  const productsHref = useProductsHref();
  const can = useCan();
  const canEdit = can("products.edit");
  const canDelete = can("products.delete");
  if (!product.storeUrl && !canEdit && !canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-[10px] text-(--s-subtle) max-[600px]:size-10"
          aria-label={t("moreActions")}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {product.storeUrl && (
          <DropdownMenuItem asChild>
            <a href={product.storeUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink />
              {t("view")}
            </a>
          </DropdownMenuItem>
        )}
        {canEdit && (
          <DropdownMenuItem asChild>
            <Link href={productsHref(`/${product.id}/edit`)}>
              <Pencil />
              {t("edit")}
            </Link>
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            {(canEdit || product.storeUrl) && <DropdownMenuSeparator />}
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(product)}>
              <Trash2 />
              {t("delete")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A link to the product's edit page; its page in the store, or plain text, for someone who can't edit it. */
function ProductLink({ product, children, ...props }: { product: VendorProduct } & Omit<React.ComponentProps<"a">, "href">) {
  const editHref = useProductsHref()(`/${product.id}/edit`);
  if (useCan()("products.edit")) {
    return (
      <Link href={editHref} {...props}>
        {children}
      </Link>
    );
  }
  if (!product.storeUrl) return <span className={props.className}>{children}</span>;
  return (
    <a href={product.storeUrl} target="_blank" rel="noopener noreferrer" {...props}>
      {children}
    </a>
  );
}

export function ProductCard({
  product,
  selected,
  selecting,
  onSelectedChange,
  onDelete,
}: {
  product: VendorProduct;
  selected: boolean;
  /** Some card is selected, so every checkbox stays visible. */
  selecting: boolean;
  onSelectedChange: (selected: boolean) => void;
  onDelete: (product: VendorProduct) => void;
}) {
  const t = useTranslations("products.list");
  const tPublish = useTranslations("products.publish");
  const tUpload = useTranslations("products.imageUpload");
  // The whole card takes dropped photos; clicks and keys keep their old jobs.
  const { getRootProps, getInputProps, isDragActive, isUploading } = useProductImageDrop({
    productId: product.id,
    images: product.images ?? [],
    noClick: true,
    noKeyboard: true,
  });
  const editHref = useProductsHref()(`/${product.id}/edit`);
  const image = product.images?.[0] ? getPublicUrl(product.images[0], "products") : "";
  const discount = discountPercent(product);
  const isDraft = product.status !== "active";

  return (
    <article
      {...getRootProps({
        role: "article",
        className: cn(
          "group relative flex flex-col overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-glass) shadow-(--s-shadow-card) transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-[3px] hover:shadow-(--s-shadow-card-hover)",
          selected && "border-(--s-primary) shadow-[0_0_0_3px_var(--s-focus-soft)]",
          isDragActive && "border-(--s-primary) shadow-[0_0_0_3px_var(--s-focus-soft)]",
        ),
      })}
    >
      <input {...getInputProps()} />
      <div className="relative aspect-[1/1.02] border-b border-(--s-line-soft) bg-(--s-surface)">
        <ProductLink product={product} className="absolute inset-0 grid place-items-center" tabIndex={-1} aria-hidden>
          {image ? (
            <Image
              src={image}
              alt=""
              fill
              sizes="(max-width: 720px) 50vw, 260px"
              className={cn("object-contain p-3.5 transition-[filter]", isDraft && "saturate-[.7]")}
            />
          ) : (
            <span className="flex flex-col items-center gap-1 text-xs text-(--s-faint)">
              <ImageIcon className="size-8" aria-hidden="true" />
              {t("noImage")}
              <span className="text-[11px] text-(--s-faint) opacity-80">{t("dropPhotosHint")}</span>
            </span>
          )}
        </ProductLink>

        {discount > 0 && (
          <div className="pointer-events-none absolute end-2.5 top-2.5">
            <DiscountBadge percent={discount} />
          </div>
        )}

        <label
          className={cn(
            "absolute start-1 top-1 grid size-10 cursor-pointer place-items-center transition-opacity duration-150",
            selected || selecting
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100",
          )}
        >
          <Checkbox
            checked={selected}
            onCheckedChange={(checked) => onSelectedChange(checked === true)}
            aria-label={t("select", { title: product.title })}
            className="size-[26px] rounded-[9px] border-[1.5px] border-(--s-field-strong) bg-(--s-surface) shadow-none"
          />
        </label>

        {isDraft ? (
          <span className="pointer-events-none absolute start-2.5 bottom-2.5 rounded-full bg-(--s-body) px-2.5 py-0.5 text-[11px] font-bold text-(--s-surface)">
            {tPublish("draft")}
          </span>
        ) : (
          <div className="pointer-events-none absolute end-2.5 bottom-2.5">
            <StockBadge quantity={product.quantity} trackStock={product.trackStock} isBundle={product.isBundle} />
          </div>
        )}

        {isUploading && (
          <div
            role="status"
            className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-(--s-surface)/70"
          >
            <span className="flex flex-col items-center gap-1.5 text-xs font-semibold text-(--s-text)">
              <LoaderCircle className="size-7 animate-spin text-(--s-primary)" aria-hidden="true" />
              {tUpload("uploading")}
            </span>
          </div>
        )}
      </div>

      {isDragActive && !isUploading && (
        <div className="pointer-events-none absolute inset-1.5 z-20 grid place-items-center rounded-[16px] border-2 border-dashed border-(--s-primary) bg-(--s-surface)/85">
          <span className="flex flex-col items-center gap-1.5 text-sm font-bold text-(--s-primary)">
            <ImageUp className="size-8" aria-hidden="true" />
            {tUpload("dropToAdd")}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-1 p-3 pb-3 min-[721px]:px-3.5">
        <span className="truncate text-xs text-(--s-faint)">{product.category?.name || "—"}</span>
        <h3 className="m-0 line-clamp-2 min-h-[44px] text-sm font-bold leading-[1.55] text-(--s-text) max-[720px]:text-[13px]">
          <ProductLink product={product} title={product.title} className="hover:text-(--s-link)">
            {product.title}
          </ProductLink>
        </h3>
        <ProductPrice product={product} />

        <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-(--s-line-soft) pt-3">
          <ProductPublishSwitch productId={product.id} status={product.status} />
          <div className="flex items-center gap-1">
            <Can to="products.edit">
              <SellerButton asChild variant="mini" size="xs" className="rounded-[10px] px-2.5">
                <Link href={editHref}>
                  <Pencil className="max-[720px]:hidden" aria-hidden />
                  {t("edit")}
                </Link>
              </SellerButton>
            </Can>
            <ProductActionsMenu product={product} onDelete={onDelete} />
          </div>
        </div>
      </div>
    </article>
  );
}

/** A product as one row, for the list view on a phone. */
export function ProductPhoneRow({
  product,
  selected,
  onSelectedChange,
  onDelete,
}: {
  product: VendorProduct;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  onDelete: (product: VendorProduct) => void;
}) {
  const t = useTranslations("products.list");
  const image = product.images?.[0] ? getPublicUrl(product.images[0], "products") : "";

  return (
    <li className={cn("flex items-start gap-2.5 p-3 [&+&]:border-t [&+&]:border-(--s-line-soft)", selected && "bg-(--s-tint)")}>
      <label className="grid size-10 shrink-0 cursor-pointer place-items-center">
        <Checkbox
          checked={selected}
          onCheckedChange={(checked) => onSelectedChange(checked === true)}
          aria-label={t("select", { title: product.title })}
          className="size-[22px] rounded-[7px] border-[1.5px] border-(--s-field-strong) bg-(--s-surface) shadow-none"
        />
      </label>
      <ProductLink product={product} tabIndex={-1} aria-hidden className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-(--s-line) bg-(--s-fill)">
        {image ? <Image src={image} alt="" fill sizes="48px" className="object-contain p-1" /> : null}
      </ProductLink>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <ProductLink product={product} className="truncate text-(length:--s-fs-md) font-bold text-(--s-text)">
          {product.title}
        </ProductLink>
        <span className="flex flex-wrap items-center justify-between gap-2">
          <ProductPrice product={product} />
          <StockBadge quantity={product.quantity} trackStock={product.trackStock} isBundle={product.isBundle} />
        </span>
        <ProductPublishSwitch productId={product.id} status={product.status} showLabel />
      </div>
      <ProductActionsMenu product={product} onDelete={onDelete} />
    </li>
  );
}
