"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { saveMessageEmails } from "@/actions/chat";
import { Toggle } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

export function MessageEmails({ on }: { on: boolean }) {
  const t = useTranslations("settings.messages");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("errors");
  const [checked, setChecked] = useState(on);
  const { pending, run } = useServerAction(saveMessageEmails, { error: "generic" }, (answer, next) => {
    if (!answer.error) return void toast.success(tCommon("saved"));
    setChecked(!next);
    toast.error(tErrors(answer.error));
  });
  return (
    <Toggle
      label={t("toggle")}
      checked={checked}
      disabled={pending}
      onChange={(event) => {
        setChecked(event.target.checked);
        run(event.target.checked);
      }}
    />
  );
}
