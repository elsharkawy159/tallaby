"use client";

import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";

import { SellerCard, StatusBadge, Tag, Toggle } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { setStorefrontAppInstalled } from "./storefront-apps.server";

/** The install switch above a storefront app's settings; `title` says what turns on. */
export function InstallCard({
  storeId,
  app,
  installed,
  readOnly,
  title,
}: {
  storeId: string;
  app: Parameters<typeof setStorefrontAppInstalled>[1];
  installed: boolean;
  readOnly: boolean;
  title: string;
}) {
  const t = useTranslations("storefrontApps");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const toggle = (on: boolean) =>
    startTransition(async () => {
      const result = await setStorefrontAppInstalled(storeId, app, on);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(on ? t("installed") : t("removed"));
      router.refresh();
    });

  return (
    <SellerCard className="flex flex-wrap items-center gap-4 px-6 py-5 max-[720px]:px-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <b className="text-(length:--s-fs-sub) text-(--s-ink)">{title}</b>
          {installed ? <StatusBadge tone="success">{t("on")}</StatusBadge> : <Tag>{t("off")}</Tag>}
        </div>
        <p className="mt-1 text-pretty text-[13px] text-(--s-subtle)">{installed ? t("onBody") : t("offBody")}</p>
      </div>
      <Toggle checked={installed} disabled={isPending || readOnly} onCheckedChange={toggle} label={<span className="sr-only">{title}</span>} />
      {isPending && <LoaderCircle className="size-4 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-hidden />}
    </SellerCard>
  );
}
