"use client";

import { TextInput } from "@/components/seller-ui";
import { useWholeNumberInput } from "@/components/form/whole-number.client";
import type { WholeNumberRange } from "@/components/form/whole-number.lib";

/** A day count that accepts Arabic digits; it only ever commits an in-range number. */
export function DaysInput({ id, value, onCommit, range }: { id: string; value: number; onCommit: (days: number) => void; range: WholeNumberRange }) {
  const input = useWholeNumberInput(value, onCommit, range);
  return <TextInput id={id} dir="ltr" {...input} className="w-28" />;
}
