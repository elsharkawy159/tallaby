"use client";

import { useId, useState, type ReactNode } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, LoaderCircle, UserX } from "lucide-react";

import { orderStatusPackPiastres, type OrderMessageApp, type OrderMessageSettings } from "@workspace/lib/order-messages";
import { Link } from "@/i18n/navigation";
import { Note, SellerButton, SellerCard, Tag, Toggle } from "@/components/seller-ui";
import { useAppPriceLabel, useInstallApp } from "../../app-install.client";
import { saveOrderMessages } from "./order-messages.server";
import { storePageHref } from "@/lib/navigation/storeless-routes.lib";

export type OrderStatusItem = { key: string; label: ReactNode; description: string; detail?: ReactNode };

/**
 * The two switches of an order message app (ROADMAP.md F-127): the order
 * confirmation, free and on by default, and the order status messages, one
 * pack off by default with its price per order. Both save on the click.
 */
export function OrderMessageSwitches({
  app,
  storeId,
  initial,
  locked = false,
  readOnly,
  confirmationDetail,
  statuses,
  statusesAvailable = true,
}: {
  app: OrderMessageApp;
  storeId: string;
  initial: OrderMessageSettings;
  /** The app can't be used now (WhatsApp while Admin has it off). */
  locked?: boolean;
  readOnly: boolean;
  confirmationDetail?: ReactNode;
  /** The messages of the pack, in order-life order. */
  statuses: OrderStatusItem[];
  /** False: no status message can be sent now, so the pack can't be turned on. */
  statusesAvailable?: boolean;
}) {
  const t = useTranslations("orderMessages");
  const priceLabel = useAppPriceLabel();
  const install = useInstallApp(storeId);
  const [settings, setSettings] = useState(initial);
  const [pending, startTransition] = useTransition();
  const disabled = pending || locked || readOnly || !settings.enabled;

  const save = (change: "confirmation" | "statuses", on: boolean) =>
    startTransition(async () => {
      const result = await saveOrderMessages(storeId, { app, change, on });
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setSettings(result.data);
      toast.success(t("saved"));
    });

  return (
    <>
      {readOnly && !locked && <Note tone="amber">{t("readOnly")}</Note>}

      {!settings.enabled && !locked && (
        <SellerCard className="flex flex-wrap items-center gap-4 px-6 py-5 max-[720px]:px-4">
          <div className="min-w-0 flex-1">
            <b className="text-(length:--s-fs-sub) text-(--s-ink)">{t("notInstalled.title")}</b>
            <p className="mt-1 text-pretty text-[13px] text-(--s-subtle)">{t("notInstalled.body")}</p>
          </div>
          <SellerButton
            disabled={pending || readOnly}
            onClick={() =>
              startTransition(async () => {
                if (await install(app)) setSettings({ enabled: true, confirmation: true, statuses: false });
              })
            }
          >
            {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Download aria-hidden />}
            {t("notInstalled.install")}
          </SellerButton>
        </SellerCard>
      )}

      <SwitchCard
        title={t(`confirmation.${app}.title`)}
        body={t(`confirmation.${app}.body`)}
        tag={<Tag tone="success">{t("free")}</Tag>}
        checked={settings.enabled && settings.confirmation && !locked}
        disabled={disabled}
        onChange={(on) => save("confirmation", on)}
      >
        {confirmationDetail}
      </SwitchCard>

      <SwitchCard
        title={t("statuses.title")}
        body={t("statuses.body")}
        tag={<Tag tone="info">{priceLabel({ model: "per_order", piastres: orderStatusPackPiastres(app) })}</Tag>}
        checked={settings.enabled && settings.statuses && !locked}
        // It can always be turned off.
        disabled={disabled || (!statusesAvailable && !settings.statuses)}
        onChange={(on) => save("statuses", on)}
      >
        <p className="text-pretty text-[13px] text-(--s-muted)">{statusesAvailable ? t("statuses.price") : t("statuses.unavailable")}</p>
        <ul className="flex flex-col divide-y divide-(--s-line-soft)">
          {statuses.map(({ key, label, description, detail }) => (
            <li key={key} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div>
                <div className="text-(length:--s-fs-md) font-semibold text-(--s-ink)">{label}</div>
                <p className="text-[12.5px] text-(--s-subtle)">{description}</p>
              </div>
              {detail}
            </li>
          ))}
        </ul>
      </SwitchCard>

      <Note icon={UserX}>
        {t("oneCustomer")}{" "}
        <Link href={storePageHref(storeId, "/orders/customers")} className="font-bold text-(--s-link) hover:underline">
          {t("customersLink")}
        </Link>
      </Note>
    </>
  );
}

function SwitchCard({
  title,
  body,
  tag,
  checked,
  disabled,
  onChange,
  children,
}: {
  title: string;
  body: string;
  tag: ReactNode;
  checked: boolean;
  disabled: boolean;
  onChange: (on: boolean) => void;
  children?: ReactNode;
}) {
  const t = useTranslations("orderMessages");
  const titleId = useId();
  return (
    <SellerCard className="flex flex-col gap-4 px-6 py-5 max-[720px]:px-4">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <b id={titleId} className="text-(length:--s-fs-sub) text-(--s-ink)">
              {title}
            </b>
            {tag}
          </div>
          <p className="mt-1 text-pretty text-[13px] text-(--s-subtle)">{body}</p>
        </div>
        <Toggle aria-labelledby={titleId} checked={checked} disabled={disabled} onCheckedChange={onChange} label={checked ? t("on") : t("off")} />
      </div>
      {children}
    </SellerCard>
  );
}
