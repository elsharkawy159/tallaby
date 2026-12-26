"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Fingerprint, Globe, Package, Palette, Search, Truck, Wallet, type LucideIcon } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { SetupStepKey } from "@/app/[locale]/(main)/_components/setup-checklist.lib";
import { SETUP_PROMPT_CHECK_EVENT } from "@/app/[locale]/(main)/_components/setup-prompts.lib";
import {
  headerSetupAction,
  parseSetupNextStep,
  shouldRecheckSetupStep,
  type SetupNextStep,
} from "@/app/[locale]/(main)/_components/setup-next-step.lib";

/** The wallet balance pill's shape beside it (dashboard-header.client.tsx): height, border, radius, type, padding. */
const PILL =
  "inline-flex h-(--s-h-md) min-w-0 shrink items-center gap-2.5 whitespace-nowrap rounded-full border border-(--s-field) px-3.5 text-[12.5px] font-semibold no-underline transition-colors duration-150 hover:border-(--s-outline) max-[600px]:h-9 max-[600px]:gap-2 max-[600px]:px-2.5 [&_svg]:size-[15px] [&_svg]:shrink-0";

/** Same icons as the home setup cards (HOME_STEP_ICONS, a server file). */
const STEP_ICONS: Record<SetupStepKey, LucideIcon> = {
  product: Package,
  delivery: Truck,
  theme: Palette,
  identity: Fingerprint,
  domain: Globe,
  seo: Search,
  wallet: Wallet,
};

/**
 * The header slot where the search was (owner, 2026-11-18): the next home
 * setup step while setup is open, then nothing ("Visit store" is the sidebar's
 * eye since 2026-11-27). The layout renders it
 * with the current value; it asks /api/setup-next-step again on a setup action
 * (requestSetupPromptCheck) and on a page change once the answer is old or the
 * seller leaves the step's own page (shouldRecheckSetupStep), so a finished
 * step moves it on without a reload.
 */
export function HeaderNextStep({
  initial,
  storeHref,
}: {
  initial: SetupNextStep | null;
  storeHref: string | null;
}) {
  const t = useTranslations("header");
  const tSteps = useTranslations("home.setup.tasks");
  const pathname = usePathname();
  // A layout re-render (store switch, refresh) brings a fresh server value: take it.
  const [state, setState] = useState({ initial, next: initial });
  if (state.initial !== initial) setState({ initial, next: initial });
  const latestRequest = useRef(0);
  const firstPath = useRef(pathname);
  // The answer on screen and when it was read; the layout's value counts as just read.
  const last = useRef<{ next: SetupNextStep | null; at: number } | null>(null);

  useEffect(() => {
    latestRequest.current++;
    last.current = { next: initial, at: Date.now() };
  }, [initial]);

  useEffect(() => {
    const check = () => {
      const request = ++latestRequest.current;
      fetch("/api/setup-next-step", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : undefined))
        .then((body: unknown) => {
          if (body === undefined || request !== latestRequest.current) return;
          const next = parseSetupNextStep(body);
          last.current = { next, at: Date.now() };
          setState((current) => ({ ...current, next }));
        })
        .catch(() => {
          // Offline or a hiccup: keep what is shown; the next page change asks again.
        });
    };
    // The layout's value is fresh on the first page; ask again only after a move, and only when it may have changed.
    if (pathname !== firstPath.current) {
      const left = firstPath.current;
      firstPath.current = pathname;
      if (shouldRecheckSetupStep(last.current, Date.now(), left)) check();
    }
    window.addEventListener(SETUP_PROMPT_CHECK_EVENT, check);
    return () => window.removeEventListener(SETUP_PROMPT_CHECK_EVENT, check);
  }, [pathname]);

  const action = headerSetupAction(state.next, storeHref);
  // "Visit store" moved to the sidebar's eye beside the collapse button (owner, 2026-11-27).
  if (!action || action.kind === "visit") return null;

  const Icon = STEP_ICONS[action.key];
  const stepTitle = tSteps(`${action.key}.title`);
  const label = t("nextStep", { step: stepTitle });
  // Mobile (owner, 2026-11-26): the pill names the step itself, and a tiny
  // "Next step" badge sits centred on its top border.
  return (
    <Link
      href={action.href}
      aria-label={label}
      title={label}
      className={cn(PILL, "relative bg-primary-soft text-primary-ink")}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary px-1.5 py-px text-[9px] leading-[1.35] font-bold whitespace-nowrap text-primary-foreground min-[601px]:hidden"
      >
        {t("nextStepShort")}
      </span>
      <Icon aria-hidden />
      <span className="truncate max-[600px]:hidden">{label}</span>
      <span className="truncate min-[601px]:hidden">{stepTitle}</span>
    </Link>
  );
}
