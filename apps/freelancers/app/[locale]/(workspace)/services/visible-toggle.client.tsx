"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { setServiceVisible } from "@/actions/services";
import { Toggle } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

/** Shows or hides an approved service at once. */
export function VisibleToggle({ id, visible }: { id: string; visible: boolean }) {
  const t = useTranslations("services");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("errors");
  const { pending, run } = useServerAction(setServiceVisible, { error: "generic" }, (answer, _id, next) => {
    if (answer.error) toast.error(tErrors(answer.error));
    else toast.success(t(next ? "shown" : "nowHidden"));
  });
  return <Toggle label={tCommon("visible")} checked={pending ? !visible : visible} disabled={pending} onChange={(event) => run(id, event.target.checked)} />;
}
