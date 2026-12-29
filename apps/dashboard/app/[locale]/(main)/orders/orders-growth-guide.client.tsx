"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";

export type OrdersGrowthGuideProps = {
  /** The store selected in the sidebar: its links (Meta Pixel, products) open on it. */
  storeId: string;
  /** Its public address to copy while the store is live; null hides the "share" step (F-145a). */
  storeUrl: string | null;
};

const LINK = "font-semibold text-(--s-link) underline-offset-2 hover:underline";

/**
 * /orders with no order yet, for a seller who can see orders (topped up or still
 * in the trial; the locked screen comes first): a short how-to for getting the
 * first orders instead of the plain empty state (owner, 2026-11-28).
 */
export function OrdersGrowthGuide({ storeId, storeUrl }: OrdersGrowthGuideProps) {
  const t = useTranslations("orders.growth");
  const steps = (
    [
      { key: "share", href: null },
      { key: "pixel", href: `/stores/${storeId}/marketing/tracking` },
      // Hidden with Marketing › Share catalog (F-190).
      // { key: "catalog", href: `/stores/${storeId}/marketing/catalog` },
      { key: "coupon", href: `/stores/${storeId}/coupons` },
      { key: "products", href: `/stores/${storeId}/products` },
    ] as const
  ).filter((step) => step.key !== "share" || storeUrl);

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col items-center px-(--s-pad-card) pb-6 pt-[26px] text-center">
      <Image src="/illustrations/empty/orders.png" alt="" aria-hidden width={96} height={96} className="size-24 select-none" />
      <b className="mt-2 text-sm font-bold text-(--s-ink)">{t("title")}</b>
      <p className="mt-1 text-[12.5px] leading-[1.7] text-(--s-subtle)">{t("description")}</p>

      <ol className="mt-4 flex w-full flex-col gap-2.5 text-start">
        {steps.map((step, i) => (
          <li key={step.key} className="flex gap-2.5 rounded-xl border border-(--s-line) bg-(--s-surface) p-3">
            <span
              aria-hidden
              className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft font-montserrat text-[11px] font-bold text-primary-ink"
            >
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5 text-[12px] leading-[1.7]">
              <b className="text-[12.5px] font-semibold text-(--s-ink)">{t(`steps.${step.key}.title`)}</b>
              <span className="text-(--s-subtle)">{t(`steps.${step.key}.body`)}</span>
              {step.key === "share" && storeUrl && <CopyStoreLink url={storeUrl} />}
              {step.href && (
                <Link href={step.href} className={`w-fit ${LINK}`}>
                  {t(`steps.${step.key}.action`)}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function CopyStoreLink({ url }: { url: string }) {
  const t = useTranslations("orders.growth");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(t("copied"));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  return (
    <div className="mt-1 flex min-w-0 items-center gap-1.5 rounded-lg border border-(--s-field) bg-(--s-tint) py-1 ps-2.5 pe-1">
      <span dir="ltr" className="min-w-0 flex-1 truncate text-start font-montserrat text-[11.5px] text-(--s-muted)">
        {url.replace(/^https?:\/\//, "")}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={t("copy")}
        title={t("copy")}
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-(--s-subtle) transition-colors duration-150 hover:bg-(--s-hover) hover:text-(--s-ink)"
      >
        {copied ? <Check className="size-3.5 text-[#16a34a]" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      </button>
    </div>
  );
}
