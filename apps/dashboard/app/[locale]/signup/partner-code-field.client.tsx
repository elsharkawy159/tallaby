"use client";

import { useTranslations } from "next-intl";
import { usePartnerCode } from "@workspace/ui/hooks/use-partner-code";
import { CheckRow } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { AUTH_INPUT_BOX, AUTH_LINK } from "../login/auth-ui";
import { checkSignupPartnerCode } from "./signup.server";

export type SavedPartnerCode = { code: string; contact: boolean } | null;

export const useStorePartnerCode = (saved: SavedPartnerCode) => usePartnerCode({ saved: saved?.code ?? null, savedContact: saved?.contact, check: checkSignupPartnerCode });

/** The optional partner code of the store form, behind a short line, and the box to be contacted (F-202d). As on tallaby.com's sign-up. */
export function PartnerCodeFields({ field, disabled }: { field: ReturnType<typeof useStorePartnerCode>; disabled: boolean }) {
  const t = useTranslations("signup.partner");
  const { value, status, open } = field;
  const button = `${AUTH_LINK} inline-flex min-h-8 items-center disabled:opacity-50`;
  return (
    <div className="flex flex-col gap-2 text-[13px] text-(--s-muted)">
      {open ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="partner-code" className="font-bold text-(--s-text)">
            {t("label")}
          </label>
          <div className={AUTH_INPUT_BOX}>
            <input
              // They pressed the line that opened it.
              autoFocus
              id="partner-code"
              dir="ltr"
              value={value}
              onChange={(event) => field.onChange(event.target.value)}
              onBlur={field.onBlur}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={disabled}
              aria-invalid={status === "unknown"}
              aria-describedby="partner-code-hint"
              className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[15px] font-semibold text-(--s-text) outline-none"
            />
          </div>
          <p id="partner-code-hint" role="status" className={cn("text-xs font-semibold empty:hidden", status === "unknown" ? "text-destructive" : "text-success")}>
            {(status === "known" || status === "unknown") && t(status)}
          </p>
        </div>
      ) : value ? (
        <p className="-mt-1 flex flex-wrap items-center gap-x-1.5">
          <span>{t("saved")}</span>
          <bdi dir="ltr" className="font-semibold text-(--s-text)">
            {value}
          </bdi>
          <button type="button" onClick={field.openField} disabled={disabled} aria-label={t("editLabel")} className={button}>
            {t("edit")}
          </button>
        </p>
      ) : (
        <button type="button" onClick={field.openField} disabled={disabled} className={`-mt-1 self-start ${button}`}>
          {t("ask")}
        </button>
      )}
      {field.canContact && <CheckRow label={t("contact")} description={t("contactNote")} checked={field.contact} onChange={(event) => field.setContact(event.target.checked)} disabled={disabled} />}
    </div>
  );
}
