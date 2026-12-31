"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SellerCard, Toggle } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { savePartnerContact } from "./partner-contact.server";

export function PartnerContactSwitch({ allowed }: { allowed: boolean }) {
  const t = useTranslations("accountPage");
  const [on, setOn] = useState(allowed);
  const [pending, startTransition] = useTransition();
  const change = (next: boolean) => {
    setOn(next);
    startTransition(async () => {
      if (await savePartnerContact(next).catch(() => false)) return;
      setOn(!next);
      toast.error(t("partnerContactFailed"));
    });
  };
  return (
    <SellerCard className="flex items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <b id="partner-contact" className="block text-sm font-semibold text-(--s-ink)">
          {t("partnerContact")}
        </b>
        <span id="partner-contact-line" className="block text-xs text-(--s-subtle)">
          {t("partnerContactLine")}
        </span>
      </div>
      <Toggle checked={on} onCheckedChange={change} disabled={pending} aria-labelledby="partner-contact" aria-describedby="partner-contact-line" className="shrink-0" />
    </SellerCard>
  );
}
