"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { saveSettings } from "@/actions/settings";
import { Toggle } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

/** Saves as it is switched, and goes back when that fails. */
export function EmailToggle({ setting, label, on }: { setting: "emailMerchants" | "emailPayouts"; label: string; on: boolean }) {
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("errors");
  const [checked, setChecked] = useState(on);
  const { pending, run } = useServerAction((next: boolean) => saveSettings({ [setting]: next }), { error: "generic" }, ({ error }, next) => {
    if (!error) return void toast.success(tCommon("saved"));
    setChecked(!next);
    toast.error(tErrors(error));
  });
  return (
    <Toggle
      label={label}
      checked={checked}
      aria-busy={pending}
      onChange={(event) => {
        // Not `disabled` while it saves: that would drop the keyboard focus.
        if (pending) return;
        setChecked(event.target.checked);
        run(event.target.checked);
      }}
    />
  );
}
