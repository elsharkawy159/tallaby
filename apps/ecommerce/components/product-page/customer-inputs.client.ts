"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  previewExtrasPiastres,
  validateCustomerInputs,
  type CustomerField,
  type CustomerInputError,
  type CustomerInputValue,
} from "@workspace/lib/products/customer-fields";

export type CustomerInputsState = {
  fields: CustomerField[];
  values: Record<string, CustomerInputValue>;
  setValue: (fieldId: string, value: Omit<CustomerInputValue, "fieldId">) => void;
  errors: Record<string, CustomerInputError["code"]>;
  setErrors: (errors: CustomerInputError[]) => void;
  /** Extras of what is filled so far (piastres), for the live price. */
  extrasPiastres: number;
  /** A photo is still uploading: the add buttons wait. */
  uploading: boolean;
  setUploading: (fieldId: string, busy: boolean) => void;
  /**
   * Checks the values (the server checks them again) and returns them, or
   * marks the fields, scrolls to the first and returns null.
   */
  collect: () => CustomerInputValue[] | null;
  /** Shows a problem that belongs to no field, such as a failed upload. */
  notify: (message: string) => void;
  /** The DOM id of a field's block. */
  domId: (fieldId: string) => string;
};

/**
 * What a shopper fills for a product's "Customer requirements" (F-91). Used by
 * the product page and by the cross-sell offer's dialog. `scope` keeps the DOM
 * ids apart when both are on one page (a duplicated product keeps its field ids).
 * `notify` must be stable; a toast unless the form sits above the toasts.
 */
export function useCustomerInputs(
  fields: CustomerField[],
  { scope = "customer-field", notify = showToast }: { scope?: string; notify?: (message: string) => void } = {},
): CustomerInputsState {
  const [values, setValues] = useState<Record<string, CustomerInputValue>>({});
  const [errors, setErrorMap] = useState<Record<string, CustomerInputError["code"]>>({});
  const [uploadingFields, setUploadingFields] = useState<Set<string>>(() => new Set());

  return useMemo<CustomerInputsState>(() => {
    const list = Object.values(values);
    const domId = (fieldId: string) => `${scope}-${fieldId}`;
    const showErrors = (found: CustomerInputError[]) => {
      setErrorMap(Object.fromEntries(found.map((error) => [error.fieldId, error.code])));
      if (found[0]) scrollToField(domId(found[0].fieldId));
    };
    return {
      fields,
      values,
      setValue: (fieldId, value) => {
        setValues((current) => ({ ...current, [fieldId]: { ...value, fieldId } }));
        setErrorMap((current) => {
          if (!current[fieldId]) return current;
          const rest = { ...current };
          delete rest[fieldId];
          return rest;
        });
      },
      errors,
      setErrors: showErrors,
      extrasPiastres: previewExtrasPiastres(fields, list),
      uploading: uploadingFields.size > 0,
      setUploading: (fieldId, busy) =>
        setUploadingFields((current) => {
          const next = new Set(current);
          if (busy) next.add(fieldId);
          else next.delete(fieldId);
          return next;
        }),
      collect: () => {
        if (!fields.length) return [];
        // Empty values are left out; the client can't know the upload folder, the server checks it.
        const result = validateCustomerInputs(fields, list, { uploadPrefix: null });
        if (!result.ok) {
          showErrors(result.errors);
          return null;
        }
        setErrorMap({});
        return list;
      },
      notify,
      domId,
    };
  }, [fields, values, errors, uploadingFields, scope, notify]);
}

const showToast = (message: string) => void toast.error(message);

/** Brings the first field to fix into view (the phone dock hides the form). */
function scrollToField(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    el.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
  });
}
