"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Copy, Pencil, UserPlus } from "lucide-react";
import { MoneyText } from "@/components/money";
import { IconButton, Row, Rows, SellerButton, StatusBadge } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { formatMoneyMarked, formatNumber } from "@/lib/i18n/format";
import type { AffiliateResult, AffiliateView } from "./affiliates.dto";
import { saveAffiliateAction } from "./affiliates.server";

/** The form and the details load on the first press: most visits only read the list. */
const AffiliateDialog = dynamic(() => import("./affiliate-dialog.client").then((m) => m.AffiliateDialog), { ssr: false });
const AffiliateDetails = dynamic(() => import("./affiliate-details.client").then((m) => m.AffiliateDetails), { ssr: false });

export type AffiliateAccess = { add: boolean; edit: boolean; delete: boolean };

/** Runs an action, says how it went and shows the new numbers. */
export function useAffiliateAction() {
  const t = useTranslations("affiliates");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<AffiliateResult>, done: string, onDone: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        // What is owed changed since the page loaded: show the new amount.
        if (result.error === "changed") router.refresh();
        return;
      }
      toast.success(done);
      onDone();
      router.refresh();
    });
  return { pending, run };
}

export function useCopy() {
  const t = useTranslations("affiliates");
  return async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const copy = useCopy();
  return (
    <SellerButton variant="mini" size="sm" onClick={() => copy(text)}>
      <Copy aria-hidden />
      {label}
    </SellerButton>
  );
}

export function AddAffiliateButton({ storeId, unit }: { storeId: string; unit: string }) {
  const t = useTranslations("affiliates");
  const [open, setOpen] = useState(false);
  const { pending, run } = useAffiliateAction();
  const close = () => setOpen(false);
  return (
    <>
      <SellerButton onClick={() => setOpen(true)}>
        <UserPlus aria-hidden />
        {t("add")}
      </SellerButton>
      {open && (
        <AffiliateDialog affiliate={null} unit={unit} pending={pending} onClose={close} onSubmit={(input) => run(() => saveAffiliateAction(storeId, null, input), t("added"), close)} />
      )}
    </>
  );
}

export function AffiliateList({ storeId, unit, rows, can }: { storeId: string; unit: string; rows: AffiliateView[]; can: AffiliateAccess }) {
  const t = useTranslations("affiliates");
  const locale = useLocale();
  const copy = useCopy();
  const [editing, setEditing] = useState<AffiliateView | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const { pending, run } = useAffiliateAction();
  // From the rows, so the details follow the page's new numbers after a payment.
  const opened = rows.find((row) => row.id === openId);
  const money = (value: number, currency: string) => <MoneyText locale={locale}>{formatMoneyMarked(value, locale, { currency })}</MoneyText>;

  return (
    <>
      <Rows>
        {rows.map((row) => {
          const owed = row.money.filter((m) => m.owed > 0);
          return (
            <Row
              key={row.id}
              // On phones the buttons go under the text, so a long name or email keeps the full width.
              className="max-[600px]:flex-wrap max-[600px]:[&>*:first-child]:basis-full"
              title={
                <>
                  <bdi className="break-words">{row.name}</bdi>
                  <StatusBadge tone={row.active ? "success" : "muted"}>{row.active ? t("active") : t("inactive")}</StatusBadge>
                </>
              }
              description={
                <>
                  <span dir="ltr" className="break-all">
                    {row.email}
                  </span>
                  <span className="flex flex-wrap gap-x-3 text-(--s-muted)">
                    <span>
                      {t("commissionShort")}{" "}
                      {row.commissionType === "percent" ? <bdi>{formatNumber(row.commissionValue / 100, locale, { style: "percent", maximumFractionDigits: 2 })}</bdi> : money(row.commissionValue, row.currency)}
                    </span>
                    <span>{t("clicksCount", { count: row.clicks })}</span>
                    <span>{t("ordersCount", { count: row.orders })}</span>
                    {owed.map((m) => (
                      <b key={m.currency} className="font-bold text-(--s-ink)">
                        {t("owed")} {money(m.owed / 100, m.currency)}
                      </b>
                    ))}
                  </span>
                </>
              }
              end={
                <>
                  <IconButton aria-label={t("copyLinkOf", { name: row.name })} title={t("copyLink")} onClick={() => copy(row.link)}>
                    <Copy aria-hidden />
                  </IconButton>
                  {can.edit && (
                    <IconButton aria-label={t("editOf", { name: row.name })} title={t("edit")} disabled={pending} onClick={() => setEditing(row)}>
                      <Pencil aria-hidden />
                    </IconButton>
                  )}
                  <SellerButton variant="mini" size="sm" aria-label={t("detailsOf", { name: row.name })} aria-haspopup="dialog" onClick={() => setOpenId(row.id)}>
                    {t("details")}
                  </SellerButton>
                </>
              }
            />
          );
        })}
      </Rows>

      {editing && (
        <AffiliateDialog
          affiliate={editing}
          unit={unit}
          pending={pending}
          onClose={() => setEditing(null)}
          onSubmit={(input) => run(() => saveAffiliateAction(storeId, editing.id, input), t("saved"), () => setEditing(null))}
        />
      )}
      {opened && <AffiliateDetails key={opened.id} storeId={storeId} affiliate={opened} can={can} onClose={() => setOpenId(null)} />}
    </>
  );
}
