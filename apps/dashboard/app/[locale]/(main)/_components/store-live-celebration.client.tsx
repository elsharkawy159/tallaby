"use client";

import { useEffect, useState } from "react";
import { PublishCelebration, type LiveSite } from "./publish-celebration.client";
import { requestSetupPromptCheck } from "./setup-prompts.lib";
import { fetchSetupNextStep } from "./setup-next-step.client";
import type { SetupStepKey } from "./setup-checklist.lib";
import { parseLiveSite, STORE_LIVE_EVENT, takeQueuedStoreLive } from "./store-live.lib";

/**
 * Mounted once in the (main) layout: shows "Your store is live!" when a page
 * announces that a store went live by itself (`announceStoreLive`), and tells
 * the setup prompts and the header's next step to look again (also for a
 * live site queued before a full page load). The dialog also points at the
 * next open setup step, from the header's own source (F-145f).
 */
export function StoreLiveCelebration() {
  const [live, setLive] = useState<LiveSite | null>(null);
  const [nextStep, setNextStep] = useState<{ key: SetupStepKey; href: string } | null>(null);

  useEffect(() => {
    let active = true;
    const show = (site: LiveSite | null) => {
      if (!site) return;
      requestSetupPromptCheck();
      setNextStep(null);
      setLive(site);
      void fetchSetupNextStep().then((next) => {
        if (active && next && !next.done) setNextStep({ key: next.key, href: next.href });
      });
    };
    const onLive = (event: Event) => show(parseLiveSite((event as CustomEvent<unknown>).detail));
    // A page that reloaded right after the store went live (the add-product form) queued it.
    show(takeQueuedStoreLive());
    window.addEventListener(STORE_LIVE_EVENT, onLive);
    return () => {
      active = false;
      window.removeEventListener(STORE_LIVE_EVENT, onLive);
    };
  }, []);

  return <PublishCelebration live={live} nextStep={nextStep} onClose={() => setLive(null)} />;
}
