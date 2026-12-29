"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { MoneyText } from "@/components/money";
import { IconButton, Row, Rows, SellerButton } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { formatDate, formatMoneyMarked, moneyUnitText } from "@/lib/i18n/format";
import type { ExpenseResult, ExpenseView } from "./expenses.dto";
import { deleteExpenseAction, saveExpenseAction } from "./expenses.server";

/** The form loads on the first press: most visits only read the numbers. */
const ExpenseDialog = dynamic(() => import("./expense-dialog.client").then((m) => m.ExpenseDialog), { ssr: false });

/** Runs an action, says how it went and shows the new numbers. */
function useExpenseAction() {
  const t = useTranslations("reports.expenses");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ExpenseResult>, done: string, close: () => void) =>
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(done);
      close();
      router.refresh();
    });
  return { pending, run };
}

export function AddExpenseButton({ storeId, unit, disabled }: { storeId: string; unit: string; disabled: boolean }) {
  const t = useTranslations("reports.expenses");
  const [open, setOpen] = useState(false);
  const { pending, run } = useExpenseAction();
  const close = () => setOpen(false);

  return (
    <>
      <SellerButton type="button" disabled={disabled} onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        {t("add")}
      </SellerButton>
      {open && (
        <ExpenseDialog expense={null} unit={unit} pending={pending} onClose={close} onSubmit={(input) => run(() => saveExpenseAction(storeId, null, input), t("added"), close)} />
      )}
    </>
  );
}

export function ExpenseList({ storeId, rows, readOnly }: { storeId: string; rows: ExpenseView[]; readOnly: boolean }) {
  const t = useTranslations("reports.expenses");
  const locale = useLocale();
  const [editing, setEditing] = useState<ExpenseView | null>(null);
  const [removing, setRemoving] = useState<ExpenseView | null>(null);
  const { pending, run } = useExpenseAction();
  const day = (value: string) => formatDate(`${value}T12:00:00Z`, locale, { dateStyle: "medium", timeZone: "UTC" });
  const amount = (row: ExpenseView) => <MoneyText locale={locale}>{formatMoneyMarked(row.amount, locale, { currency: row.currency })}</MoneyText>;

  return (
    <>
      <Rows>
        {rows.map((row) => {
          const name = `${t(`categories.${row.category}`)}, ${day(row.spentOn)}`;
          return (
            <Row
              key={row.id}
              title={t(`categories.${row.category}`)}
              description={
                <>
                  {day(row.spentOn)}
                  {row.note && (
                    <bdi className="block break-words text-(--s-muted)">{row.note}</bdi>
                  )}
                </>
              }
              end={
                <>
                  <b className="me-1 text-sm font-bold text-(--s-ink) tabular-nums">{amount(row)}</b>
                  <IconButton type="button" aria-label={t("editOf", { name })} title={t("edit")} disabled={readOnly || pending} onClick={() => setEditing(row)}>
                    <Pencil aria-hidden />
                  </IconButton>
                  <IconButton type="button" aria-label={t("deleteOf", { name })} title={t("delete")} disabled={readOnly || pending} onClick={() => setRemoving(row)}>
                    <Trash2 aria-hidden />
                  </IconButton>
                </>
              }
            />
          );
        })}
      </Rows>

      {editing && (
        <ExpenseDialog
          expense={editing}
          unit={moneyUnitText(locale, { currency: editing.currency })}
          pending={pending}
          onClose={() => setEditing(null)}
          onSubmit={(input) => run(() => saveExpenseAction(storeId, editing.id, input), t("saved"), () => setEditing(null))}
        />
      )}
      <ConfirmActionDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("deleteTitle")}
        description={removing && (
          <>
            {t(`categories.${removing.category}`)} · {amount(removing)} · {day(removing.spentOn)}
          </>
        )}
        confirmLabel={t("delete")}
        destructive
        pending={pending}
        onConfirm={() => removing && run(() => deleteExpenseAction(storeId, removing.id), t("deleted"), () => setRemoving(null))}
      />
    </>
  );
}
