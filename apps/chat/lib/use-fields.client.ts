"use client";

import { useId, useState } from "react";
import type { z } from "zod";
import { fieldErrors } from "./field-errors.lib";

/** One form's fields: their ids, and which of them are wrong. Put `onInput` on the form. */
export function useFields() {
  const form = useId();
  const [wrong, setWrong] = useState<string[]>([]);
  return {
    /** Visited pages stay in the document, so two forms can have a "title" at the same time. */
    id: (name: string) => `${form}${name}`,
    isWrong: (name: string) => wrong.includes(name),
    /** Marks what the schema refuses and goes to the first of it. True when everything is fine. */
    accepts(schema: z.ZodType, input: unknown, element: HTMLFormElement): boolean {
      const names = fieldErrors(schema, input);
      setWrong(names);
      const first = names[0] && element.elements.namedItem(names[0]);
      if (first instanceof HTMLElement) first.focus();
      return names.length === 0;
    },
    /** A field being corrected is no longer marked. */
    onInput(event: React.FormEvent<HTMLFormElement>) {
      const { name } = event.target as HTMLInputElement;
      if (wrong.includes(name)) setWrong(wrong.filter((other) => other !== name));
    },
  };
}
