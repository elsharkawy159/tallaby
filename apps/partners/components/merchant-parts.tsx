import { useTranslations } from "next-intl";
import type { MerchantStage } from "@workspace/lib/partners";
import { StatusBadge, type BadgeTone } from "@/components/ui";

const TONES: Record<MerchantStage, BadgeTone> = { on_trial: "info", active: "success", quiet: "warning", trial_ended: "muted" };

/** Where a merchant is. The text says it, the colour only helps. */
export function StageBadge({ stage, notCounted = false }: { stage: MerchantStage; notCounted?: boolean }) {
  const t = useTranslations("stages");
  return notCounted ? <StatusBadge>{t("not_counted")}</StatusBadge> : <StatusBadge tone={TONES[stage]}>{t(stage)}</StatusBadge>;
}

/** A store's name in its own direction, or that it has none yet. */
export function MerchantName({ name }: { name: string }) {
  const t = useTranslations("stages");
  return name ? <bdi className="font-semibold text-(--s-ink) [overflow-wrap:anywhere]">{name}</bdi> : <span className="font-semibold text-(--s-muted)">{t("unnamed")}</span>;
}
