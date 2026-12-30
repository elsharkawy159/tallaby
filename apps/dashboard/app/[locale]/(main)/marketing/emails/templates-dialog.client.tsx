"use client";

import { useTranslations } from "next-intl";
import { Tag } from "lucide-react";
import { EMAIL_TEMPLATE_IDS, emailTemplate, type EmailBlock, type EmailTemplateId } from "@workspace/lib/email-campaigns";
import { Modal } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

/** The ready designs as small mockups; picking one starts (or replaces) the email. */
export function EmailTemplatesDialog({
  open,
  onOpenChange,
  replacing = false,
  pending,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The email already has a design, which the picked one replaces. */
  replacing?: boolean;
  pending: boolean;
  onPick: (id: EmailTemplateId) => void;
}) {
  const t = useTranslations("emailCampaigns.templates");
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={t("title")} description={t(replacing ? "replaceHint" : "hint")} width={720} className="max-h-[90dvh] overflow-y-auto">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-busy={pending}>
        {EMAIL_TEMPLATE_IDS.map((id) => (
          <li key={id}>
            <button
              type="button"
              disabled={pending}
              onClick={() => onPick(id)}
              className="flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border-[1.5px] border-(--s-field) bg-(--s-surface) text-start outline-none transition-colors duration-150 hover:border-(--s-primary) focus-visible:border-(--s-primary) focus-visible:shadow-[0_0_0_4px_var(--s-focus-soft)] disabled:cursor-wait disabled:opacity-60"
            >
              <TemplateMockup id={id} />
              <span className="block px-3 py-2.5">
                <b className="block text-(length:--s-fs-md) font-bold text-(--s-ink)">{t(`${id}.name`)}</b>
                <small className="block text-xs leading-[1.6] text-(--s-subtle)">{t(`${id}.body`)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

/** Drawn from the template's own blocks, so it can't drift from the email. */
function TemplateMockup({ id }: { id: EmailTemplateId }) {
  return (
    <span aria-hidden className="flex h-40 items-start justify-center overflow-hidden bg-(--s-fill) px-5 pt-4">
      <span className="flex w-full max-w-36 flex-col items-center gap-1.5 overflow-hidden rounded-t-lg bg-(--s-surface) pb-3 shadow-sm">
        {emailTemplate(id, "en").design.blocks.map((block) => (
          <MockBlock key={block.id} type={block.type} />
        ))}
      </span>
    </span>
  );
}

const line = "block h-1.5 rounded-full bg-(--s-line)";

function MockBlock({ type }: { type: EmailBlock["type"] }) {
  switch (type) {
    case "header":
      return (
        <span className="mb-1 grid h-5 w-full place-items-center bg-(--s-primary)">
          <span className="block h-1.5 w-8 rounded-full bg-white/80" />
        </span>
      );
    case "heading":
      return <span className="block h-2.5 w-20 rounded-full bg-(--s-ink)" />;
    case "text":
      return (
        <span className="flex w-full flex-col items-center gap-1">
          <span className={cn(line, "w-24")} />
          <span className={cn(line, "w-16")} />
        </span>
      );
    case "products":
      return (
        <span className="grid w-full grid-cols-2 gap-1.5 px-3">
          <span className="block h-9 rounded bg-(--s-focus-soft)" />
          <span className="block h-9 rounded bg-(--s-focus-soft)" />
        </span>
      );
    case "coupon":
      return (
        <span className="grid h-8 w-28 place-items-center rounded border border-dashed border-(--s-primary) text-(--s-primary)">
          <Tag className="size-3.5" />
        </span>
      );
    case "button":
      return <span className="block h-3.5 w-14 rounded bg-accent" />;
    case "social":
      return (
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block size-2 rounded-full bg-(--s-line)" />
          ))}
        </span>
      );
    default:
      return null;
  }
}
