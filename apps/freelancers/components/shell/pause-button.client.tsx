"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { setPaused } from "@/actions/profile";
import { Button } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

/** Pauses or resumes the profile. The page around it refreshes by itself. */
export function PauseButton({ paused, ...props }: { paused: boolean } & Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  const t = useTranslations("settings.pause");
  const tErrors = useTranslations("errors");
  const { pending, run } = useServerAction(setPaused, { error: "generic" }, (answer, next) => {
    if (answer.error) toast.error(tErrors(answer.error));
    else toast.success(t(next ? "pausedToast" : "resumedToast"));
  });
  return (
    <Button disabled={pending} onClick={() => run(!paused)} {...props}>
      {t(paused ? "resume" : "pause")}
    </Button>
  );
}
