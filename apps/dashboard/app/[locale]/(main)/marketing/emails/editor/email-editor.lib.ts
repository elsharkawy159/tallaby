import { designFromText, EMAIL_BLOCKS_MAX, type EmailBlock, type EmailBlockType, type EmailDesign } from "@workspace/lib/email-campaigns";
import type { StoreCampaign } from "@workspace/lib/email-campaigns/server";
import { MEDIA_BUCKET } from "@workspace/lib/media";

/** Pure steps of the email editor (ROADMAP.md F-198): each takes a design and returns a new one. */

const SHOP_NOW = { ar: "تسوق الآن", en: "Shop now" } as const;

/** The saved design; a draft from before the editor becomes one, with the same words and products. */
export function campaignDesign(campaign: Pick<StoreCampaign, "subject" | "body" | "ctaLabel" | "productIds" | "design" | "locale">): EmailDesign {
  if (campaign.design) return campaign.design;
  return designFromText({
    heading: campaign.subject.slice(0, 120),
    body: campaign.body,
    buttonLabel: campaign.ctaLabel || SHOP_NOW[campaign.locale],
    productIds: campaign.productIds,
  });
}

export function newBlock(type: EmailBlockType, id: string, locale: "ar" | "en"): EmailBlock {
  switch (type) {
    case "header":
      return { id, type, align: "center" };
    case "heading":
    case "text":
      return { id, type, text: "", align: "start" };
    case "image":
      return { id, type, path: null, alt: "", link: { to: "home" } };
    case "button":
      return { id, type, label: SHOP_NOW[locale], align: "center", link: { to: "home" } };
    case "products":
      return { id, type, productIds: [], layout: "grid", showPrice: true };
    case "coupon":
      return { id, type, couponId: null, text: "" };
    case "divider":
    case "social":
      return { id, type };
  }
}

/** Adds a block after `afterId`, else at the end but above the closing social links. */
export function addBlock(design: EmailDesign, block: EmailBlock, afterId: string | null): EmailDesign {
  if (design.blocks.length >= EMAIL_BLOCKS_MAX) return design;
  const after = design.blocks.findIndex((other) => other.id === afterId);
  const end = design.blocks.at(-1)?.type === "social" ? design.blocks.length - 1 : design.blocks.length;
  const at = after >= 0 ? after + 1 : end;
  return { ...design, blocks: design.blocks.toSpliced(at, 0, block) };
}

export function replaceBlock(design: EmailDesign, block: EmailBlock): EmailDesign {
  return { ...design, blocks: design.blocks.map((other) => (other.id === block.id ? block : other)) };
}

export function removeBlock(design: EmailDesign, id: string): EmailDesign {
  return { ...design, blocks: design.blocks.filter((block) => block.id !== id) };
}

/** How many products the other blocks already use: the limit is for the whole email. */
export function productsElsewhere(design: EmailDesign, blockId: string): number {
  return design.blocks.reduce((count, block) => (block.type === "products" && block.id !== blockId ? count + block.productIds.length : count), 0);
}

/** A media library picture's place in its bucket, from its public address. */
export function mediaPathOf(url: string): string | null {
  const marker = `/object/public/${MEDIA_BUCKET}/`;
  const at = url.indexOf(marker);
  return at < 0 ? null : url.slice(at + marker.length).split(/[?#]/)[0] || null;
}
