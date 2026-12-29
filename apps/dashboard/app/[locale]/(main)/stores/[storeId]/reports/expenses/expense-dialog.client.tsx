"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { Field, InputGroup, Modal, NativeSelect, SellerButton, TextInput } from "@/components/seller-ui";
import { cairoToday } from "@/lib/analytics/cairo-days.lib";
import { EXPENSE_CATEGORIES, EXPENSE_FIRST_DAY, EXPENSE_MAX, EXPENSE_NOTE_MAX, type ExpenseCategory, type ExpenseInput, type ExpenseView } from "./expenses.dto";

/** Adds an expense or changes one. Mounted only while open, so it always starts from the saved values. */
export function ExpenseDialog({
  expense,
  unit,
  pending,
  onSubmit,
  onClose,
}: {
  /** Null: a new expense. */
  expense: ExpenseView | null;
  /** The currency, beside the amount. */
  unit: string;
  pending: boolean;
  onSubmit: (input: ExpenseInput) => void;
  onClose: () => void;
}) {
  const t = useTranslations("reports.expenses");
  const tCommon = useTranslations("common");
  const id = useId();
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? cairoToday());
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "ads");
  const [note, setNote] = useState(expense?.note ?? "");

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      title={expense ? t("edit") : t("add")}
      footer={
        <>
          <SellerButton variant="outline" type="button" onClick={onClose} disabled={pending}>
            {tCommon("cancel")}
          </SellerButton>
          <SellerButton type="submit" form={`${id}-form`} disabled={pending}>
            {pending && <LoaderCircle className="animate-spin" aria-hidden />}
            {expense ? t("save") : t("add")}
          </SellerButton>
        </>
      }
    >
      <form
        id={`${id}-form`}
        className="grid grid-cols-2 gap-4 max-[480px]:grid-cols-1"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({ amount: Number(amount), spentOn, category, note });
        }}
      >
        <Field label={t("amount")} htmlFor={`${id}-amount`}>
          <InputGroup
            id={`${id}-amount`}
            type="number"
            inputMode="decimal"
            min="0.01"
            max={EXPENSE_MAX}
            step="0.01"
            required
            autoFocus
            end={unit}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={pending}
          />
        </Field>
        <Field label={t("date")} htmlFor={`${id}-date`}>
          <TextInput
            id={`${id}-date`}
            type="date"
            min={EXPENSE_FIRST_DAY}
            max={cairoToday()}
            required
            value={spentOn}
            onChange={(e) => setSpentOn(e.target.value)}
            disabled={pending}
          />
        </Field>
        <Field label={t("category")} htmlFor={`${id}-category`} className="col-span-full">
          <NativeSelect id={`${id}-category`} value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} disabled={pending}>
            {EXPENSE_CATEGORIES.map((key) => (
              <option key={key} value={key}>
                {t(`categories.${key}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("note")} hint={t("optional")} htmlFor={`${id}-note`} className="col-span-full">
          <TextInput id={`${id}-note`} maxLength={EXPENSE_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} disabled={pending} />
        </Field>
      </form>
    </Modal>
  );
}
