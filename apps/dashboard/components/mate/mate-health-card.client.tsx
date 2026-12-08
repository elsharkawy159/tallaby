"use client";

import { useId, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, Lightbulb, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { StoreHealth, StoreHealthCheck, StoreHealthStatus } from "@workspace/lib/stores/health";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const STATUS_LOOK: Record<StoreHealthStatus, { icon: LucideIcon; className: string }> = {
  fail: { icon: AlertCircle, className: "text-destructive" },
  warn: { icon: AlertTriangle, className: "text-accent-ink" },
  tip: { icon: Lightbulb, className: "text-(--s-muted)" },
  ok: { icon: CheckCircle2, className: "text-success" },
};

/** The ring's colour follows the score: red under half, amber under 80%, green from there. */
function scoreTone(score: number): string {
  if (score < 50) return "text-destructive";
  if (score < 80) return "text-accent-ink";
  return "text-success";
}

const RING = 2 * Math.PI * 22;

/**
 * Tallaby Mate's store health card (docs/plans/tallaby-mate.md §5.3): the
 * score, then what to fix (red, then amber, then tips) with a Fix link each,
 * and what's done folded under "Done (n)". Drawn from the server's checks only.
 */
export function MateHealthCard({ health, onNavigate }: { health: StoreHealth; onNavigate?: () => void }) {
  const t = useTranslations("mate.panel.health");
  const [showDone, setShowDone] = useState(false);
  const doneId = useId();
  const open = health.checks.filter((check) => check.status !== "ok");
  const done = health.checks.filter((check) => check.status === "ok");
  const score = Math.max(0, Math.min(100, Math.round(health.score)));

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-(--s-line) bg-(--s-surface)">
      <div className="flex items-center gap-3 px-3.5 py-3">
        <svg viewBox="0 0 52 52" className={cn("size-12 shrink-0 -rotate-90", scoreTone(score))} aria-hidden>
          <circle cx="26" cy="26" r="22" fill="none" strokeWidth="5" className="stroke-(--s-fill)" />
          <circle
            cx="26"
            cy="26"
            r="22"
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            stroke="currentColor"
            strokeDasharray={`${(RING * score) / 100} ${RING}`}
          />
        </svg>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-(--s-ink)">{t("score", { score })}</p>
          <p className="text-xs text-(--s-muted)">{t("passed", { passed: health.passed, total: health.total })}</p>
        </div>
      </div>

      {open.length > 0 && (
        <ul className="m-0 list-none border-t border-(--s-line-soft) p-0">
          {open.map((check) => (
            <HealthRow key={check.key} check={check} onNavigate={onNavigate} />
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <div className="border-t border-(--s-line-soft)">
          <button
            type="button"
            aria-expanded={showDone}
            aria-controls={doneId}
            onClick={() => setShowDone((value) => !value)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent px-3.5 py-2.5 text-start text-xs font-semibold text-(--s-muted) hover:text-(--s-ink)"
          >
            {t("done", { count: done.length })}
            <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-200 motion-reduce:transition-none", showDone && "rotate-180")} />
          </button>
          <ul id={doneId} hidden={!showDone} className="m-0 list-none p-0 pb-1">
            {done.map((check) => (
              <HealthRow key={check.key} check={check} onNavigate={onNavigate} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function HealthRow({ check, onNavigate }: { check: StoreHealthCheck; onNavigate?: () => void }) {
  const t = useTranslations("mate.panel.health");
  const { icon: Icon, className } = STATUS_LOOK[check.status];
  const label = t(`checks.${check.key}.${check.status === "ok" ? "ok" : "todo"}`, { count: check.count ?? 0 });
  return (
    <li className="flex items-center gap-2.5 px-3.5 py-2">
      <Icon aria-hidden className={cn("size-4 shrink-0", className)} />
      <span className="sr-only">{t(`status.${check.status}`)}: </span>
      <span className={cn("min-w-0 flex-1 text-[13px] leading-snug", check.status === "ok" ? "text-(--s-muted)" : "text-(--s-text)")}>{label}</span>
      {check.status !== "ok" && (
        <Link
          href={check.href}
          onClick={onNavigate}
          className="shrink-0 rounded-full border border-(--s-field) px-2.5 py-1 text-xs font-semibold text-(--s-primary) no-underline transition-colors hover:border-(--s-outline-hover) hover:bg-(--s-hover)"
        >
          {t("fix")}
        </Link>
      )}
    </li>
  );
}
