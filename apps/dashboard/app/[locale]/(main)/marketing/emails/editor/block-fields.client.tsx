"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Bold, List } from "lucide-react";
import {
  CAMPAIGN_BODY_MAX,
  CAMPAIGN_PRODUCTS_MAX,
  EMAIL_ALT_MAX,
  EMAIL_BUTTON_MAX,
  EMAIL_COUPON_TEXT_MAX,
  EMAIL_HEADING_MAX,
  EMAIL_LINK_KINDS,
  EMAIL_LINK_PATH_MAX,
  hasLink,
  isEmailLinkPath,
  type EmailAlign,
  type EmailBlock,
  type EmailDesign,
  type EmailLink,
} from "@workspace/lib/email-campaigns";
import type { CampaignProductOption } from "@workspace/lib/email-campaigns/server";
import { MEDIA_BUCKET } from "@workspace/lib/media";
import { RemoteImage } from "@/components/media/remote-image";
import { Field, IconButton, NativeSelect, Note, Segmented, TextArea, TextInput, Toggle } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { getPublicUrl } from "@/lib/utils";
import { mediaPathOf, productsElsewhere } from "./email-editor.lib";
import { ProductPicker } from "./product-picker.client";

// The media library is large: it loads with the first picture block a seller opens.
const MediaPicker = dynamic(() => import("@/components/media/media-adapter.client").then((module) => module.MediaPicker), { ssr: false });

export type EditorChoices = {
  storeId: string;
  products: CampaignProductOption[];
  coupons: { id: string; code: string; name: string }[];
  hasSocial: boolean;
};

type FieldsProps<T extends EmailBlock["type"]> = {
  block: Extract<EmailBlock, { type: T }>;
  design: EmailDesign;
  choices: EditorChoices;
  onChange: (block: EmailBlock) => void;
};

/** The settings of the open block. */
export function BlockFields(props: { block: EmailBlock; design: EmailDesign; choices: EditorChoices; onChange: (block: EmailBlock) => void }) {
  const { block, ...rest } = props;
  switch (block.type) {
    case "header":
      return <AlignField value={block.align} onChange={(align) => rest.onChange({ ...block, align })} />;
    case "heading":
      return <HeadingFields block={block} {...rest} />;
    case "text":
      return <TextFields block={block} {...rest} />;
    case "image":
      return <ImageFields block={block} {...rest} />;
    case "button":
      return <ButtonFields block={block} {...rest} />;
    case "products":
      return <ProductsFields block={block} {...rest} />;
    case "coupon":
      return <CouponFields block={block} {...rest} />;
    case "social":
      return <SocialFields {...rest} />;
    case "divider":
      return null;
  }
}

function AlignField({ value, onChange }: { value: EmailAlign; onChange: (align: EmailAlign) => void }) {
  const t = useTranslations("emailCampaigns.editor");
  return (
    <Field label={t("align.label")}>
      <Segmented
        className="self-start"
        label={t("align.label")}
        value={value}
        onChange={onChange}
        options={[
          { value: "start", label: t("align.start") },
          { value: "center", label: t("align.center") },
        ]}
      />
    </Field>
  );
}

function HeadingFields({ block, onChange }: FieldsProps<"heading">) {
  const t = useTranslations("emailCampaigns");
  const id = `email-${block.id}`;
  return (
    <>
      <Field label={t("editor.blocks.heading")} htmlFor={id} error={hasLink(block.text) ? t("errors.bodyLink") : undefined}>
        <TextInput id={id} value={block.text} maxLength={EMAIL_HEADING_MAX} aria-invalid={hasLink(block.text)} onChange={(e) => onChange({ ...block, text: e.target.value })} />
      </Field>
      <AlignField value={block.align} onChange={(align) => onChange({ ...block, align })} />
    </>
  );
}

function TextFields({ block, onChange }: FieldsProps<"text">) {
  const t = useTranslations("emailCampaigns");
  const input = useRef<HTMLTextAreaElement>(null);
  const id = `email-${block.id}`;

  /** Rewrites the selected text and keeps it selected. */
  const change = (format: (selected: string) => string) => {
    const el = input.current;
    if (!el) return;
    const [from, to] = [el.selectionStart, el.selectionEnd];
    const next = format(block.text.slice(from, to));
    onChange({ ...block, text: `${block.text.slice(0, from)}${next}${block.text.slice(to)}`.slice(0, CAMPAIGN_BODY_MAX) });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(from, from + next.length);
    });
  };

  return (
    <>
      <Field
        label={t("editor.blocks.text")}
        htmlFor={id}
        note={t("editor.textHint")}
        error={hasLink(block.text) ? t("errors.bodyLink") : undefined}
      >
        <div className="flex gap-1">
          <IconButton aria-label={t("editor.bold")} title={t("editor.bold")} onClick={() => change((text) => `**${text || t("editor.boldText")}**`)}>
            <Bold aria-hidden />
          </IconButton>
          <IconButton
            aria-label={t("editor.list")}
            title={t("editor.list")}
            onClick={() => change((text) => (text || t("editor.listItem")).split("\n").map((line) => `- ${line}`).join("\n"))}
          >
            <List aria-hidden />
          </IconButton>
        </div>
        <TextArea ref={input} id={id} rows={6} value={block.text} maxLength={CAMPAIGN_BODY_MAX} aria-invalid={hasLink(block.text)} onChange={(e) => onChange({ ...block, text: e.target.value })} />
      </Field>
      <AlignField value={block.align} onChange={(align) => onChange({ ...block, align })} />
    </>
  );
}

function ImageFields({ block, choices, onChange }: FieldsProps<"image">) {
  const t = useTranslations("emailCampaigns");
  const id = `email-${block.id}`;
  return (
    <>
      <Field label={t("editor.blocks.image")}>
        {block.path && (
          <span className="relative block h-36 overflow-hidden rounded-xl border border-(--s-line) bg-(--s-fill)">
            <RemoteImage src={getPublicUrl(block.path, MEDIA_BUCKET)} alt={block.alt} fill sizes="480px" className="object-contain" />
          </span>
        )}
        <MediaPicker storeId={choices.storeId} onPick={(asset) => onChange({ ...block, path: mediaPathOf(asset.url) })} />
      </Field>
      <Field label={t("editor.alt")} htmlFor={id} note={t("editor.altHint")} error={hasLink(block.alt) ? t("errors.bodyLink") : undefined}>
        <TextInput id={id} value={block.alt} maxLength={EMAIL_ALT_MAX} onChange={(e) => onChange({ ...block, alt: e.target.value })} />
      </Field>
      <LinkFields id={id} link={block.link} products={choices.products} optional onChange={(link) => onChange({ ...block, link })} />
    </>
  );
}

function ButtonFields({ block, choices, onChange }: FieldsProps<"button">) {
  const t = useTranslations("emailCampaigns");
  const id = `email-${block.id}`;
  return (
    <>
      <Field label={t("editor.buttonText")} htmlFor={id} error={hasLink(block.label) ? t("errors.ctaLink") : undefined}>
        <TextInput id={id} value={block.label} maxLength={EMAIL_BUTTON_MAX} aria-invalid={hasLink(block.label)} onChange={(e) => onChange({ ...block, label: e.target.value })} />
      </Field>
      <LinkFields id={id} link={block.link} products={choices.products} onChange={(link) => link && onChange({ ...block, link })} />
      <AlignField value={block.align} onChange={(align) => onChange({ ...block, align })} />
    </>
  );
}

/** Where a button or picture leads: only the store's own pages (the server checks it again). */
function LinkFields({
  id,
  link,
  products,
  optional = false,
  onChange,
}: {
  id: string;
  link: EmailLink | null;
  products: CampaignProductOption[];
  optional?: boolean;
  onChange: (link: EmailLink | null) => void;
}) {
  const t = useTranslations("emailCampaigns.editor.link");
  const pick = (to: string) => {
    if (to === "product") onChange({ to, productId: null });
    else if (to === "path") onChange({ to, path: "/" });
    else onChange(to === "home" || to === "products" ? { to } : null);
  };
  return (
    <>
      <Field label={t("label")} htmlFor={`${id}-link`}>
        <NativeSelect id={`${id}-link`} value={link?.to ?? ""} onChange={(e) => pick(e.target.value)}>
          {optional && <option value="">{t("none")}</option>}
          {EMAIL_LINK_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(kind)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      {link?.to === "product" && (
        <Field label={t("product")} htmlFor={`${id}-product`}>
          <NativeSelect id={`${id}-product`} value={link.productId ?? ""} onChange={(e) => onChange({ to: "product", productId: e.target.value || null })}>
            <option value="">{t("chooseProduct")}</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      {link?.to === "path" && (
        <Field label={t("pathLabel")} htmlFor={`${id}-path`} note={t("pathHint")} error={isEmailLinkPath(link.path) ? undefined : t("pathError")}>
          <TextInput
            id={`${id}-path`}
            dir="ltr"
            value={link.path}
            maxLength={EMAIL_LINK_PATH_MAX}
            placeholder="/pages/about"
            aria-invalid={!isEmailLinkPath(link.path)}
            onChange={(e) => onChange({ to: "path", path: e.target.value.trim() })}
          />
        </Field>
      )}
    </>
  );
}

function ProductsFields({ block, design, choices, onChange }: FieldsProps<"products">) {
  const t = useTranslations("emailCampaigns.editor");
  return (
    <>
      <Field label={t("products.label")}>
        <ProductPicker
          id={block.id}
          products={choices.products}
          value={block.productIds}
          max={CAMPAIGN_PRODUCTS_MAX - productsElsewhere(design, block.id)}
          onChange={(productIds) => onChange({ ...block, productIds })}
        />
      </Field>
      <Field label={t("layout.label")}>
        <Segmented
          className="self-start"
          label={t("layout.label")}
          value={block.layout}
          onChange={(layout) => onChange({ ...block, layout })}
          options={[
            { value: "grid", label: t("layout.grid") },
            { value: "list", label: t("layout.list") },
          ]}
        />
      </Field>
      <Toggle id={`email-${block.id}-price`} label={t("showPrice")} checked={block.showPrice} onCheckedChange={(showPrice) => onChange({ ...block, showPrice })} />
    </>
  );
}

function CouponFields({ block, choices, onChange }: FieldsProps<"coupon">) {
  const t = useTranslations("emailCampaigns");
  const id = `email-${block.id}`;
  // A saved coupon that ended is no longer a choice: the select shows "Choose" and the block says what's missing.
  const known = choices.coupons.some((coupon) => coupon.id === block.couponId);
  return (
    <>
      <Field label={t("editor.coupon.label")} htmlFor={id} error={block.couponId && !known ? t("errors.couponEnded") : undefined}>
        {choices.coupons.length > 0 ? (
          <NativeSelect id={id} value={known ? block.couponId! : ""} onChange={(e) => onChange({ ...block, couponId: e.target.value || null })}>
            <option value="">{t("editor.coupon.choose")}</option>
            {choices.coupons.map((coupon) => (
              <option key={coupon.id} value={coupon.id}>
                {coupon.name === coupon.code ? coupon.code : `${coupon.code} · ${coupon.name}`}
              </option>
            ))}
          </NativeSelect>
        ) : (
          <Note>
            {t("editor.coupon.none")}{" "}
            <Link href={`/stores/${choices.storeId}/coupons`} className="underline underline-offset-2">
              {t("editor.coupon.create")}
            </Link>
          </Note>
        )}
      </Field>
      <Field label={t("editor.coupon.text")} htmlFor={`${id}-text`} error={hasLink(block.text) ? t("errors.bodyLink") : undefined}>
        <TextInput id={`${id}-text`} value={block.text} maxLength={EMAIL_COUPON_TEXT_MAX} onChange={(e) => onChange({ ...block, text: e.target.value })} />
      </Field>
    </>
  );
}

function SocialFields({ choices }: Pick<FieldsProps<"social">, "choices">) {
  const t = useTranslations("emailCampaigns.editor.social");
  return (
    <Note tone={choices.hasSocial ? "default" : "amber"}>
      {t(choices.hasSocial ? "hint" : "none")}{" "}
      <Link href={`/stores/${choices.storeId}/website/social`} className="underline underline-offset-2">
        {t("open")}
      </Link>
    </Note>
  );
}
