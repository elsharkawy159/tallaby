"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { TalentSavedKind } from "@workspace/lib/freelancers";
import { cn } from "@workspace/ui/lib/utils";
import { setSaved } from "@/actions/hiring";
import { Button } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { signInHref } from "@/lib/auth/next-path.lib";
import { markSaved, useSaved } from "@/lib/saved-changes.client";
import { useServerAction } from "@/lib/use-server-action.client";

const HEART = "absolute end-3 top-3 z-10 grid size-10 cursor-pointer place-items-center rounded-full border border-(--s-line) bg-(--s-surface) text-(--s-muted) shadow-(--s-shadow-card) transition-colors duration-150 hover:text-(--s-ink)";

type Props = {
  kind: TalentSavedKind;
  id: string;
  /** What is being saved, for screen readers. */
  name: string;
  /** Null for someone who isn't signed in: the button leads to sign-in, then to `page`. */
  saved: boolean | null;
  page: string;
  /** With its word, for the service's or the person's own page. */
  wide?: boolean;
};

/** Saves for later. It shows at once, and goes back if the server says no. */
export function SaveButton({ kind, id, name, saved: initial, page, wide = false }: Props) {
  const t = useTranslations("public.save");
  const tErrors = useTranslations("errors");
  const saved = useSaved(id, initial ?? false);
  const { pending, run } = useServerAction(setSaved, { error: "generic" }, (answer, input) => {
    if (!answer.error) return;
    markSaved(input.id, !input.saved);
    toast.error(answer.error === "limit_reached" ? t("full") : tErrors(answer.error));
  });
  const label = t("label", { name });
  const icon = <Heart aria-hidden className={cn("size-[18px]", saved && "fill-destructive text-destructive")} />;

  if (initial === null) {
    const link = (
      <Link href={signInHref("/login", page)} rel="nofollow" prefetch={false} {...(wide ? {} : { "aria-label": label, className: HEART })}>
        {icon}
        {wide && t("save")}
      </Link>
    );
    return wide ? (
      <Button asChild variant="outline" size="wide">
        {link}
      </Button>
    ) : (
      link
    );
  }

  const toggle = () => {
    if (pending) return;
    markSaved(id, !saved);
    run({ kind, id, saved: !saved });
  };
  return wide ? (
    <Button variant="outline" size="wide" onClick={toggle}>
      {icon}
      {t(saved ? "saved" : "save")}
    </Button>
  ) : (
    <button type="button" aria-pressed={saved} aria-label={label} onClick={toggle} className={HEART}>
      {icon}
    </button>
  );
}
