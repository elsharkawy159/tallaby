"use client";

import { useTranslations } from "next-intl";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { ORDER_EMAIL_MAX } from "@workspace/lib/orders/notification-email";

export type OrderEmailFieldProps = {
  value: string;
  required: boolean;
  invalid: boolean;
  /** The cart has a digital product: its file goes there (F-108f). */
  forFile: boolean;
  onChange: (value: string) => void;
};

/** For a customer with no real email: the order's confirmation goes there, and a digital product's file. */
export function OrderEmailField(email: OrderEmailFieldProps) {
  const t = useTranslations("checkout.simpleForm");
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="checkout-email">{email.required ? (
                <>
                  {t("emailLabel")}
                  <span className="text-red-500"> *</span>
                </>
              ) : (
                t("email")
              )}</Label>
      <Input
        id="checkout-email"
        type="email"
        inputMode="email"
        autoComplete="email"
        dir="ltr"
        maxLength={ORDER_EMAIL_MAX}
        className="text-start rtl:text-end"
        value={email.value}
        aria-required={email.required || undefined}
        aria-invalid={email.invalid || undefined}
        onChange={(e) => email.onChange(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">{t(email.forFile ? "emailForFileHint" : "emailHint")}</p>
      {email.invalid && (
        <p role="alert" className="text-xs text-red-500">
          {t(email.forFile ? "errors.emailForFile" : email.required && !email.value.trim() ? "errors.emailRequired" : "errors.email")}
        </p>
      )}
    </div>
  );
}
